const { z } = require('zod');

// Schema for UUID route parameter
const idParamSchema = z.string().uuid({ message: 'Invalid item id' });

// Schema for creating an inventory item
const createInventoryItemSchema = z.object({
  name: z
    .string({
      required_error: 'Item name is required',
      invalid_type_error: 'Item name must be a string',
    })
    .trim()
    .min(1, 'Item name cannot be empty')
    .max(100, 'Item name cannot exceed 100 characters'),
  unit: z
    .string({
      required_error: 'Unit is required',
      invalid_type_error: 'Unit must be a string',
    })
    .trim()
    .min(1, 'Unit cannot be empty')
    .max(50, 'Unit cannot exceed 50 characters'),
  quantity: z
    .number({ invalid_type_error: 'Quantity must be a number' })
    .int('Quantity must be a whole number')
    .min(0, 'Quantity cannot be negative')
    .default(0)
    .optional(),
  initialQuantity: z
    .number({ invalid_type_error: 'Initial quantity must be a number' })
    .int('Quantity must be a whole number')
    .min(0, 'Initial quantity cannot be negative')
    .optional(),
  reorderLevel: z
    .number({ invalid_type_error: 'Reorder level must be a number' })
    .int('Reorder level must be a whole number')
    .min(0, 'Reorder level cannot be negative')
    .default(0)
    .optional(),
});

// Schema for updating an inventory item
// Note: quantity is strictly NOT updatable here per requirement
const updateInventoryItemSchema = z
  .object({
    name: z
      .string({ invalid_type_error: 'Item name must be a string' })
      .trim()
      .min(1, 'Item name cannot be empty')
      .max(100, 'Item name cannot exceed 100 characters')
      .optional(),
    unit: z
      .string({ invalid_type_error: 'Unit must be a string' })
      .trim()
      .min(1, 'Unit cannot be empty')
      .max(50, 'Unit cannot exceed 50 characters')
      .optional(),
    reorderLevel: z
      .number({ invalid_type_error: 'Reorder level must be a number' })
      .int('Reorder level must be a whole number')
      .min(0, 'Reorder level cannot be negative')
      .optional(),
  })
  .superRefine((data, ctx) => {
    const updatableKeys = ['name', 'unit', 'reorderLevel'];
    const hasAnyField = updatableKeys.some((k) => data[k] !== undefined);
    if (!hasAnyField) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'No changes provided',
      });
    }
  });

// Schema for listing inventory items
const listInventoryQuerySchema = z.object({
  search: z.string().trim().optional(),
  lowStockOnly: z
    .union([z.string(), z.boolean()])
    .optional()
    .transform((val) => {
      if (typeof val === 'boolean') return val;
      if (typeof val === 'string') return val.toLowerCase() === 'true';
      return false;
    }),
  page: z.union([z.string(), z.number()]).optional(),
  limit: z.union([z.string(), z.number()]).optional(),
});

// Schema for Stock IN transaction
const stockInSchema = z.object({
  quantity: z
    .number({
      required_error: 'Quantity is required',
      invalid_type_error: 'Quantity must be a number',
    })
    .int('Quantity must be a whole number')
    .positive('Quantity must be greater than 0'),
  note: z
    .string({ invalid_type_error: 'Note must be a string' })
    .trim()
    .max(1000, 'Note cannot exceed 1000 characters')
    .nullable()
    .optional(),
});

// Schema for Stock OUT transaction
const stockOutSchema = z.object({
  quantity: z
    .number({
      required_error: 'Quantity is required',
      invalid_type_error: 'Quantity must be a number',
    })
    .int('Quantity must be a whole number')
    .positive('Quantity must be greater than 0'),
  note: z
    .string({ invalid_type_error: 'Note must be a string' })
    .trim()
    .max(1000, 'Note cannot exceed 1000 characters')
    .nullable()
    .optional(),
  assetId: z
    .string({ invalid_type_error: 'assetId must be a string' })
    .uuid({ message: 'Invalid asset id' })
    .nullable()
    .optional(),
});

/**
 * Calculates a rolling 90-day moving average stock-out forecast for an inventory item.
 *
 * @param {object|Array} itemOrTxns - Inventory item object { quantity, reorderLevel, createdAt } or array of OUT txns
 * @param {Array|object} outTxnsOrItem - Array of StockTxn records { quantity, createdAt } or item object
 * @param {object} [options] - Optional overrides (e.g. { now: Date })
 * @returns {object} Forecast metrics or insufficient data indicator
 */
function calculateStockForecast(itemOrTxns, outTxnsOrItem, options = {}) {
  let item = {};
  let outTxns = [];
  let opts = options || {};

  if (Array.isArray(itemOrTxns)) {
    outTxns = itemOrTxns;
    item = outTxnsOrItem && typeof outTxnsOrItem === 'object' ? outTxnsOrItem : {};
  } else {
    item = itemOrTxns && typeof itemOrTxns === 'object' ? itemOrTxns : {};
    outTxns = Array.isArray(outTxnsOrItem) ? outTxnsOrItem : [];
    opts = options || {};
  }

  const now = opts.now instanceof Date ? opts.now : new Date();
  const quantity = Math.max(0, Number(item?.quantity) || 0);
  const reorderLevel = Math.max(0, Number(item?.reorderLevel) || 0);

  const ninetyDaysMs = 90 * 24 * 60 * 60 * 1000;
  const windowStart = new Date(now.getTime() - ninetyDaysMs);

  // Filter outTxns strictly within the rolling 90-day window ending now (ignoring non-OUT if passed)
  const relevantTxns = outTxns.filter((txn) => {
    if (txn.type && txn.type !== 'OUT') return false;
    const txnDate = new Date(txn.createdAt);
    return txnDate >= windowStart && txnDate <= now;
  });

  const totalOut = relevantTxns.reduce((sum, txn) => sum + (Number(txn.quantity) || 0), 0);

  // If no OUT history exists in window or totalOut is 0
  if (relevantTxns.length === 0 || totalOut <= 0) {
    return {
      hasSufficientData: false,
      message: 'Insufficient data to generate forecast',
      avgMonthlyOut: null,
      avgDailyOut: null,
      daysOfStockLeft: null,
      projectedStockOutDate: null,
      suggestedReorderQty: null,
      isWarning: false,
    };
  }

  // Handle window shorter than 90 days (item newer than 3 months)
  let spanDays = 90;
  if (item?.createdAt) {
    const itemCreated = new Date(item.createdAt);
    const itemAgeMs = now.getTime() - itemCreated.getTime();
    if (itemAgeMs > 0) {
      const itemAgeDays = itemAgeMs / (24 * 60 * 60 * 1000);
      if (itemAgeDays < 90) {
        spanDays = Math.max(1, itemAgeDays);
      }
    }
  }

  // Moving average daily and monthly consumption
  const rawDailyOut = totalOut / spanDays;
  const avgDailyOut = Math.round(rawDailyOut * 100) / 100;
  const avgMonthlyOut = Math.round((rawDailyOut * 30) * 100) / 100;

  // Days of stock left: quantity / avgDailyOut, rounded down
  let daysOfStockLeft = 0;
  if (quantity > 0 && rawDailyOut > 0) {
    daysOfStockLeft = Math.floor(quantity / rawDailyOut);
  }

  // Projected stock-out date
  const projectedStockOutDateObj = new Date(now.getTime() + daysOfStockLeft * 24 * 60 * 60 * 1000);
  const projectedStockOutDate = projectedStockOutDateObj.toISOString().split('T')[0];

  // Suggested reorder quantity: buffer for reorderLevel + 30 days of consumption
  const targetBuffer = reorderLevel + Math.ceil(rawDailyOut * 30);
  const suggestedReorderQty = Math.max(0, targetBuffer - quantity);

  // Highlighted warning when days left is below 14 or stock is under reorder level
  const isWarning = daysOfStockLeft < 14 || quantity <= reorderLevel;

  return {
    hasSufficientData: true,
    avgMonthlyOut,
    avgDailyOut,
    daysOfStockLeft,
    projectedStockOutDate,
    suggestedReorderQty,
    isWarning,
  };
}

module.exports = {
  idParamSchema,
  createInventoryItemSchema,
  updateInventoryItemSchema,
  listInventoryQuerySchema,
  stockInSchema,
  stockOutSchema,
  calculateStockForecast,
};

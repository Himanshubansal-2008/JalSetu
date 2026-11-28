const prisma = require('../config/prisma');

/**
 * GET /api/alerts
 * Returns live operational alerts (new/unresolved faulty assets, low stock consumables)
 * for the authenticated user's Gram Panchayat.
 */
async function getAlerts(req, res, next) {
  try {
    const gpId = req.user?.gpId;
    const isSuperAdmin = req.user?.role === 'SUPER_ADMIN';

    if (!gpId && !isSuperAdmin) {
      return res.status(401).json({ error: 'Unauthorized: missing Gram Panchayat scoping' });
    }

    const whereScope = gpId ? { gpId } : {};

    const [faultyAssets, inventoryItems] = await Promise.all([
      prisma.asset.findMany({
        where: {
          ...whereScope,
          status: 'FAULTY',
        },
        select: {
          id: true,
          name: true,
          type: true,
          status: true,
          notes: true,
          createdAt: true,
          events: {
            take: 1,
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              kind: true,
              note: true,
              createdAt: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      prisma.inventoryItem.findMany({
        where: whereScope,
        select: {
          id: true,
          name: true,
          unit: true,
          quantity: true,
          reorderLevel: true,
        },
      }),
    ]);

    const lowStockItems = inventoryItems.filter(
      (item) => item.quantity <= item.reorderLevel
    );

    return res.status(200).json({
      alerts: {
        faultyAssets,
        lowStockItems,
        totalCount: faultyAssets.length + lowStockItems.length,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getAlerts,
};

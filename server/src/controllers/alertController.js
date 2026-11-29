const prisma = require('../prisma');

/**
 * GET /api/alerts
 * Returns live operational alerts (new/unresolved faulty assets, low stock consumables)
 * for the authenticated user's Gram Panchayat.
 *
 * Faulty assets are ordered by their actual fault/event occurrence date descending,
 * rather than the static asset installation/creation date.
 */
async function getAlerts(req, res, next) {
  try {
    const gpId = req.user?.gpId;
    const isSuperAdmin = req.user?.role === 'SUPER_ADMIN';

    if (!gpId && !isSuperAdmin) {
      return res.status(401).json({ error: 'Unauthorized: missing Gram Panchayat scoping' });
    }

    const whereScope = gpId ? { gpId } : {};

    const [rawFaultyAssets, inventoryItems] = await Promise.all([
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

    // Order faulty assets by latest fault event timestamp descending, falling back to asset creation
    const faultyAssets = rawFaultyAssets
      .map((asset) => {
        const latestEvent = asset.events?.[0];
        const faultTimestamp = latestEvent
          ? new Date(latestEvent.createdAt).getTime()
          : new Date(asset.createdAt).getTime();
        return {
          ...asset,
          faultDate: latestEvent ? latestEvent.createdAt : asset.createdAt,
          _faultTimestamp: faultTimestamp,
        };
      })
      .sort((a, b) => b._faultTimestamp - a._faultTimestamp)
      .map(({ _faultTimestamp, ...cleanAsset }) => cleanAsset)
      .slice(0, 10);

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

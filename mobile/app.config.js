const { withGradleProperties } = require('@expo/config-plugins');

function withCustomGradleProperties(config) {
  return withGradleProperties(config, (modConfig) => {
    const propsToSet = {
      'android.enableMinifyInReleaseBuilds': 'false',
      'android.enableShrinkResourcesInReleaseBuilds': 'false',
    };

    Object.entries(propsToSet).forEach(([key, value]) => {
      const existing = modConfig.modResults.find((item) => item.key === key);
      if (existing) {
        existing.value = value;
      } else {
        modConfig.modResults.push({
          type: 'property',
          key,
          value,
        });
      }
    });

    return modConfig;
  });
}

module.exports = ({ config } = {}) => {
  const baseConfig = config || {};
  const rawKey = (process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || '').trim();
  const isValidMapsKey = Boolean(
    rawKey &&
    !rawKey.startsWith('$') &&
    !rawKey.startsWith('<') &&
    !rawKey.startsWith('YOUR_') &&
    rawKey.length > 10
  );

  const androidConfig = {
    ...baseConfig.android,
    permissions: [
      'android.permission.CAMERA',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.READ_MEDIA_IMAGES',
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.ACCESS_COARSE_LOCATION',
      'android.permission.POST_NOTIFICATIONS',
    ],
  };

  if (isValidMapsKey) {
    androidConfig.config = {
      ...baseConfig.android?.config,
      googleMaps: {
        apiKey: rawKey,
      },
    };
  } else if (baseConfig.android?.config?.googleMaps) {
    // Prevent unescaped placeholders or empty objects from breaking Android manifest merger
    const { googleMaps, ...restConfig } = baseConfig.android.config;
    androidConfig.config = restConfig;
  }

  const updatedConfig = {
    ...baseConfig,
    android: androidConfig,
  };

  return withCustomGradleProperties(updatedConfig);
};

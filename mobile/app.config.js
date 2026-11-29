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
  const googleMapsApiKey = (
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ||
    'AIzaSyCMGu8Xj3CzKe-HkYk0-hGvYI8yUrrIXlI'
  ).trim();

  const updatedConfig = {
    ...baseConfig,
    android: {
      ...baseConfig.android,
      config: {
        ...baseConfig.android?.config,
        googleMaps: {
          apiKey: googleMapsApiKey,
        },
      },
      permissions: [
        'android.permission.CAMERA',
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
        'android.permission.READ_MEDIA_IMAGES',
        'android.permission.ACCESS_FINE_LOCATION',
        'android.permission.ACCESS_COARSE_LOCATION',
        'android.permission.POST_NOTIFICATIONS',
      ],
    },
  };

  return withCustomGradleProperties(updatedConfig);
};

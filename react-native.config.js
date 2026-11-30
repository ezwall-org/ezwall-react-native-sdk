module.exports = {
  dependency: {
    platforms: {
      android: {
        sourceDir: './android',
        packageImportPath: 'import gg.ezwall.reactnative.EzwallPackage;',
        packageInstance: 'new EzwallPackage()',
      },
      ios: null,
    },
  },
};

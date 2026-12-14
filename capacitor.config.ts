const config = {
  appId: 'id.my.lenteraramadan.app',
  appName: 'Lentera Ramadan',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_icon',
      iconColor: '#0F766E',
      sound: 'adzan_notif.ogg',
    },
  },
};

export default config;

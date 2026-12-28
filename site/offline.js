// installs the offline helper on the live site
if ('serviceWorker' in navigator && !self.DriftApp) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));

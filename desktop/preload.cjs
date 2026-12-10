const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('daymarkDesktop', true);

'use strict';
var createClient = require('../lib/client');
var client = createClient({
  catalog: require('../catalog.json'), storage: localStorage,
  secureStorage: typeof __CHMU_PUBLIC_BUILD__ !== 'undefined' && __CHMU_PUBLIC_BUILD__ ? undefined : Pebble.secureStorage,
  fetch: function(url, init) { return fetch(url, init); }, geolocation: navigator.geolocation,
  readSource: function(request) { return Pebble.readSource(request); },
  subscribeSource: function(request) { return Pebble.subscribeSource(request); },
  // Native plugins have no JavaScript timers. The host bounds the source
  // session; the client checks elapsed time whenever a bridge call finishes.
  now: function() { return Date.now(); }
});

Pebble.registerSourceHandler(async function(request, respond) {
  try { respond.data(await client.getWeather(request)); }
  catch (error) { respond.error(error.code || 'PLUGIN_UNAVAILABLE', error.message || 'ČHMÚ weather unavailable'); }
});
Pebble.registerConfigHandler(async function(message, respond) {
  try {
    if (message.type === 'getState') { respond(client.state()); }
    else if (message.type === 'setStation' || message.type === 'setCompleteWeather' ||
        message.type === 'setAppData' || message.type === 'setUVSource') {
      var revision = client.settingsRevision();
      var updated;
      if (message.type === 'setStation') { updated = client.setStation(message.locationId, message.stationId); }
      else if (message.type === 'setUVSource') { updated = client.setUVSource(message.source); }
      else { updated = client[message.type](message.enabled); }
      if (updated.settings.revision !== revision) { Pebble.refreshSources(['weather/location']); }
      respond(updated);
    } else if (message.type === 'refresh') {
      try { await client.getWeather({category:'weather', item:'location'}, true); }
      catch (error) {
        var unavailable = client.state();
        unavailable.refreshError = 'Weather could not be refreshed. Check the location details below.';
        respond(unavailable);
        return;
      }
      Pebble.refreshSources(['weather/location']);
      respond(client.state());
    } else { respond({error:'Unknown settings request'}); }
  } catch (error) { respond({error:error.message || 'Could not update settings'}); }
});

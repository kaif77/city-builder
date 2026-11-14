import { generateWorldData, type NewCityOptions } from './mapGen';

self.onmessage = (event: MessageEvent<NewCityOptions>) => {
  try {
    const data = generateWorldData(event.data);
    self.postMessage({ ok: true, data });
  } catch (error) {
    self.postMessage({ ok: false, message: error instanceof Error ? error.message : String(error) });
  }
};

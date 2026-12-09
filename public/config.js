// The page's configuration, which every module imports from here. It isn't edited: feed configs live in
// public/configs/ (default.js unless the URL names one), laid over the built-in national-only config in
// modules/config/builtin.js. URL parameters:
//   ?config=/configs/<name>.js   which feed config to run
//   ?override={"key": value}     patch keys the config already has (modules/config/load.js)
import { loadConfig } from "./modules/config/load.js";

export const {
    brand,
    clock,
    config,
    locationConfig,
    displayUnits,
    bumperBackgroundsRandom,
    stationIdBlurbs,
    weatherIcons,
    holidayMapping,
} = await loadConfig();

import {inflateSync as raw,unzlibSync} from 'fflate';
import {Buffer} from 'buffer';
export const inflateRawSync = value=>Buffer.from(raw(value));
export const inflateSync = value=>Buffer.from(unzlibSync(value));

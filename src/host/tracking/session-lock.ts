import { bindDll, withMemory } from "winui-svelte/win32";

const THIS_SERVER = 0n;
const THIS_SESSION = 0xff_ff_ff_ff;
const SESSION_INFO_EX = 25;
const POINTER_BYTES = 8;
const DWORD_BYTES = 4;
const FALSE = 0;

// WTSINFOEXW: the level, then a union aligned to 8 bytes that starts with the session's id, state and flags
const FLAGS_OFFSET = 16;
const INFO_BYTES = 20;
const FLAGS_LOCKED = 0;

/** Tells whether the PC is at its lock screen */
export function createLockReader() {
  const sessions = bindDll({
    dll: "wtsapi32.dll",
    functions: {
      query: ["WTSQuerySessionInformationW", ["pointer", "u32", "i32", "pointer", "pointer"], "i32"],
      free: ["WTSFreeMemory", ["pointer"], "i32"]
    }
  });
  const kernel = bindDll({
    dll: "kernel32.dll",
    functions: {
      copy: ["RtlMoveMemory", ["pointer", "pointer", "i64"], "u32"]
    }
  });

  function flagsAt(address: bigint) {
    return withMemory({
      size: INFO_BYTES,
      alignment: POINTER_BYTES,
      use(info) {
        kernel.copy(info, address, BigInt(INFO_BYTES));
        return info.readU32(FLAGS_OFFSET);
      }
    });
  }

  return function isLocked() {
    return withMemory({
      size: POINTER_BYTES + DWORD_BYTES,
      alignment: POINTER_BYTES,
      use: addressOut =>
        withMemory({
          size: DWORD_BYTES,
          alignment: DWORD_BYTES,
          use(sizeOut) {
            const isRead = sessions.query(THIS_SERVER, THIS_SESSION, SESSION_INFO_EX, addressOut, sizeOut) !== FALSE;
            if (!isRead) {
              return false;
            }

            const address = addressOut.readBytes(0, POINTER_BYTES).readBigUInt64LE();
            try {
              return flagsAt(address) === FLAGS_LOCKED;
            } finally {
              sessions.free(address);
            }
          }
        })
    });
  };
}

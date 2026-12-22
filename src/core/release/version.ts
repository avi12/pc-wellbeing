import manifest from "#root/package.json" with { type: "json" };

/** The version this code was released as, or is on its way to: an installed copy goes by its folder's version instead */
export const SOURCE_VERSION = manifest.version;

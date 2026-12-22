import { SECOND_MS } from "#src/core/duration.ts";
import type { DataFolder } from "#src/host/storage/data-folder.ts";

import { wireHost } from "./wiring.ts";

/**
 * How often Windows' region settings are read again. Windows announces a change only to window procedures, which the host
 * has none of, and a read is two registry values, so a slow look is the cheap way to follow it
 */
const REGION_CHECK_MS = 30 * SECOND_MS;

/** Wires the parts, starts them, and stops them again on `stop` */
export function startHost({
  dataFolder,
  appFolder,
  isDev
}: {
  dataFolder: DataFolder;
  appFolder: string;
  isDev: boolean;
}) {
  const { promise: done, resolve: quit } = Promise.withResolvers<void>();
  const { database, region, insights, model, updates, wellbeing, session, recorder, tray } = wireHost({
    dataFolder,
    appFolder,
    isDev,
    quit
  });

  recorder.start();
  insights.start();
  model.start();
  updates.start();
  // A changed region changes how dates read and where the week starts: the window shows it at once
  const regionTimer = setInterval(() => {
    if (region.refresh()) {
      wellbeing.publish();
    }
  }, REGION_CHECK_MS);
  regionTimer.unref();

  return {
    done,
    show: session.show,
    /** Sends the window the state again, as the code that builds it is now */
    republish: wellbeing.publish,
    /** After the single instance is released: starts a newer version the user asked for, and moves Start with Windows to it */
    handOver: updates.handOver,
    stop() {
      updates.stop();
      insights.stop();
      model.stop();
      recorder.stop();
      clearInterval(regionTimer);
      session.close();
      tray.remove();
      database.close();
    }
  };
}

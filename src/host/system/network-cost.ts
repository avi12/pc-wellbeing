import { NetworkCostType } from "winui-svelte/bindings/windows/networking/connectivity/NetworkCostType";
import { NetworkInformation } from "winui-svelte/bindings/windows/networking/connectivity/NetworkInformation";

/** Costs Windows gives a connection with a data plan: a fixed allowance, or paid by use */
const METERED_COSTS: ReadonlySet<NetworkCostType> = new Set([NetworkCostType.Fixed, NetworkCostType.Variable]);

/**
 * Whether Windows counts the internet connection as metered, read from `NetworkInformation`'s connection
 * cost: a data plan, roaming, over its limit, or background data restricted. No connection is not metered
 */
export function isConnectionMetered() {
  const cost = NetworkInformation.getInternetConnectionProfile()?.getConnectionCost();
  if (cost == null) {
    return false;
  }

  return (
    METERED_COSTS.has(cost.networkCostType) || cost.roaming || cost.overDataLimit || cost.backgroundDataUsageRestricted
  );
}

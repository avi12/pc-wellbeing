<script lang="ts">
  import { Glyph } from "#src/ui/shared/glyphs.ts";
  import { SettingsId } from "#src/ui/settings/automation-ids.ts";
  import Switch from "#src/ui/shared/Switch.svelte";
  import type { UpdateState } from "#src/core/release/update-status.ts";
  import VersionCard from "#src/ui/settings/VersionCard.svelte";
  import { ActionKind } from "#src/ui/view.ts";
  import type { Act } from "#src/ui/view.ts";
  import { SettingsExpander } from "winui-svelte/settings";

  const HEADER = "Update automatically";

  interface Props {
    update: UpdateState;
    act: Act;
  }

  const props: Props = $props();
  let isOpen = $state(true);
</script>

<SettingsExpander
  description="New versions download in the background and start the next time the app does"
  header={HEADER}
  headerIcon={Glyph.UPDATE}
  bind:isExpanded={isOpen}
>
  <Switch
    automationId={SettingsId.AUTO_UPDATE}
    automationName={HEADER}
    isOn={props.update.isOn}
    onchange={isOn =>
      void props.act({
        kind: ActionKind.SET_AUTO_UPDATE,
        isOn
      })}
  />
  {#snippet items()}
    <VersionCard act={props.act} update={props.update} />
  {/snippet}
</SettingsExpander>

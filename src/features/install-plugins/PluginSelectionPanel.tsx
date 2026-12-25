import { resolveCopy, useI18n } from "../../shared/i18n";
import { pluginErrorMessage, pluginSelectionCopy } from "./pluginSelectionCopy";
import type { PluginCandidate } from "./pluginSelectionTypes";
import type { PluginSelectionController } from "./usePluginSelection";
import "./PluginSelectionPanel.css";

export type PluginSelectionView = Pick<PluginSelectionController, "status" | "inventory" | "error" | "saving" | "draft" | "reload" | "choose">;

function hasDllWarning(file: PluginCandidate) {
  return file.selectable && !file.retainOnly && file.check !== "supported" && file.check !== "policy_excluded";
}

export function PluginSelectionPanel({ controller, disabled = false, showFeedback = true }: { controller: PluginSelectionView; disabled?: boolean; showFeedback?: boolean }) {
  const { locale } = useI18n();
  const copy = resolveCopy(pluginSelectionCopy, locale);
  if (controller.status === "loading") return <p role="status" className="plugin-selection__hint">{copy.loading}</p>;
  if (controller.status === "ready" && !controller.inventory && !controller.error) return null;
  return <section className="plugin-selection" aria-label={copy.title}>
    <h4>{copy.title}</h4>
    <p className="plugin-selection__hint">{controller.draft ? copy.draftHint : copy.hint}</p>
    {showFeedback && controller.error !== null && <div role="alert" className="plugin-selection__error">{pluginErrorMessage(controller.error, copy)} <button type="button" onClick={controller.reload} disabled={controller.saving}>{copy.retry}</button></div>}
    {controller.inventory && <>
      <ul>{controller.inventory.files.map((file) => <li key={file.fileId}>
        <label>{(file.selectable || file.selected || file.retainOnly) && <input type="checkbox" checked={file.selected} disabled={disabled || controller.saving || !file.selectable}
          onChange={(event) => { void controller.choose(file.fileId, event.target.checked).catch(() => {}); }} />}
          <span><code>{file.relativePath}</code><small className={hasDllWarning(file) ? "plugin-selection__warning" : undefined}>{file.excludedByPackage ? copy.packageExcluded : file.retainOnly ? copy.retained : copy.checks[file.check]}{file.managed ? ` · ${copy.managed}` : ""}</small></span>
        </label>
      </li>)}</ul>
      {controller.inventory.files.some(hasDllWarning)
        ? <p role="status" className="plugin-selection__hint plugin-selection__warning">{copy.warning}</p>
        : controller.inventory.files.some((file) => file.selectable || file.retainOnly) && <p className="plugin-selection__hint">{copy.dependency}</p>}
    </>}
    {showFeedback && controller.saving && <p role="status">{copy.saving}</p>}
  </section>;
}

import { ReadDocBlockInteractionQuery, SelectDocSelectionGroupCommand, type DocBlockInteraction } from '@searsuite/sear-assembly-doc';
import type { DocViewRuntime } from '@searsuite/sear-assembly-setup';
import { DocSelectionPointType, DocSelectionType, DocSelectionUpdateMode, type DocBlockSelection } from '@searsuite/sear-domain-doc';
import { DocActionMenuAdapter } from './DocActionMenuAdapter';

/** Selects the current block through the owning editor before displaying its actions. */
export abstract class DocBlockHandleAdapter extends DocActionMenuAdapter {
  protected selectBlock(runtime: DocViewRuntime, source: DocBlockInteraction): DocBlockInteraction | null | undefined {
    const current = runtime.queries.run(ReadDocBlockInteractionQuery, source.path ?? source.index);
    if (!current || current.id !== source.id) return null;
    if (!current.selected) {
      const selection: DocBlockSelection = {
        id: 'block', groupId: 'block', type: DocSelectionType.Block, parentPath: source.path?.slice(0, -1) ?? [],
        from: source.path?.at(-1) ?? source.index, to: (source.path?.at(-1) ?? source.index) + 1,
      };
      runtime.commands.run(SelectDocSelectionGroupCommand, {
        selections: [selection],
        anchor: { type: DocSelectionPointType.Boundary, path: selection.parentPath, offset: selection.from },
        head: { type: DocSelectionPointType.Boundary, path: selection.parentPath, offset: selection.to },
        mode: DocSelectionUpdateMode.Replace,
      });
    }
    return runtime.queries.run(ReadDocBlockInteractionQuery, source.path ?? source.index) ?? undefined;
  }
}

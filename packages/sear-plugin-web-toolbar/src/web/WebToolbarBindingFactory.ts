import { ToolbarBindingFactory } from '../ToolbarBindingFactory';
import { WebToolbarPanel } from './WebToolbarPanel';
import { WebToolbarDialog } from './WebToolbarDialog';
import { WebToolbarHint } from './WebToolbarHint';
import { WebStatusNotice } from './WebStatusNotice';
import { WebBoundStatusNotice } from './WebBoundStatusNotice';

type Controls = ToolbarBindingFactory<HTMLElement, KeyboardEvent, Document>;

/** Default overlay controls for one editor's toolbar, formula bar and status surfaces. */
export class WebToolbarBindingFactory extends ToolbarBindingFactory<HTMLElement, KeyboardEvent, Document> {
  public createPanel(...args: Parameters<Controls['createPanel']>): ReturnType<Controls['createPanel']> {
    return new WebToolbarPanel(...args);
  }

  public createDialog(...args: Parameters<Controls['createDialog']>): ReturnType<Controls['createDialog']> {
    return new WebToolbarDialog(...args);
  }

  public createHint(...args: Parameters<Controls['createHint']>): ReturnType<Controls['createHint']> {
    return new WebToolbarHint(...args);
  }

  public createNotice(...args: Parameters<Controls['createNotice']>): ReturnType<Controls['createNotice']> {
    return new WebStatusNotice(...args);
  }

  public bindNotice(...[hint, view, own]: Parameters<Controls['bindNotice']>): ReturnType<Controls['bindNotice']> {
    const notice = new WebBoundStatusNotice(hint, view);
    own(() => notice.dispose());
    return notice;
  }
}

export function createToolbarBindingFactory(): Controls {
  return new WebToolbarBindingFactory();
}

import type { FileDownload, WebServiceClient, XmlDocumentParser, XmlXPathEngine } from '@searsuite/sear-foundation-platform';
import type { UserInteractionService } from '@searsuite/sear-foundation-user-interaction';
import type { SheetClipboard } from '@searsuite/sear-plugin-clipboard';
import {
  WebFetchServiceClient,
  WebFileDownload,
  WebUserInteractionService,
  WebXmlDocumentParser,
  WebXmlXPathEngine,
  createWebTextShaper,
} from '@searsuite/sear-browser-adapters';
import { WebSheetClipboard } from './WebSheetClipboard';

type Service<T> = new (...args: never[]) => T;

interface SheetHostDefaults {
  readonly fileDownload: Service<FileDownload>;
  readonly createTextShaper: typeof createWebTextShaper;
  readonly clipboard: Service<SheetClipboard>;
  readonly userInteraction: Service<UserInteractionService>;
  readonly xmlDocumentParser: Service<XmlDocumentParser>;
  readonly xmlXPathEngine: Service<XmlXPathEngine>;
  readonly webServiceClient: Service<WebServiceClient>;
}

/** Web implementations supplied by a Sheet host at its composition root. */
export const WebSheetAdapterDefaults: SheetHostDefaults = {
  fileDownload: WebFileDownload,
  createTextShaper: createWebTextShaper,
  clipboard: WebSheetClipboard,
  userInteraction: WebUserInteractionService,
  xmlDocumentParser: WebXmlDocumentParser,
  xmlXPathEngine: WebXmlXPathEngine,
  webServiceClient: WebFetchServiceClient,
};

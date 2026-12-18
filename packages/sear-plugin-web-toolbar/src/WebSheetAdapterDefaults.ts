import {
  WebFetchServiceClient,
  WebFileDownload,
  WebUserInteractionService,
  WebXmlDocumentParser,
  WebXmlXPathEngine,
  createWebTextShaper,
} from '@searsuite/sear-browser-adapters';
import { WebSheetClipboard } from './WebSheetClipboard';

/** Web implementations supplied by a Sheet host at its composition root. */
export const WebSheetAdapterDefaults = {
  fileDownload: WebFileDownload,
  createTextShaper: createWebTextShaper,
  clipboard: WebSheetClipboard,
  userInteraction: WebUserInteractionService,
  xmlDocumentParser: WebXmlDocumentParser,
  xmlXPathEngine: WebXmlXPathEngine,
  webServiceClient: WebFetchServiceClient,
} as const;

import type { XmlDocumentParser, XmlXPathEngine } from '@searsuite/sear-foundation-platform';
import { WebXmlDocumentParser } from './WebXmlDocumentParser';
import { WebXmlXPathEngine } from './WebXmlXPathEngine';

/** The query engine must understand the opaque values returned by its paired parser. */
export function createWebXmlServices(): { parser: XmlDocumentParser; engine: XmlXPathEngine } {
  return { parser: new WebXmlDocumentParser(), engine: new WebXmlXPathEngine() };
}

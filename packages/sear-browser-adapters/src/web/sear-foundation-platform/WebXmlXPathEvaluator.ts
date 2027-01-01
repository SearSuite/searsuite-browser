import { Injectable } from '@searsuite/sear-foundation-di';
import { createWebXmlServices } from './createWebXmlServices';
import { XmlXPathEvaluator, type XmlDocumentParser, type XmlXPathEngine } from '@searsuite/sear-foundation-platform';

/** Browser-native XML/XPath evaluator for standalone use. */
@Injectable()
export class WebXmlXPathEvaluator extends XmlXPathEvaluator {
  public static readonly symbol: symbol = Symbol.for('WebXmlXPathEvaluator');

  public constructor(services: { parser: XmlDocumentParser; engine: XmlXPathEngine } = createWebXmlServices()) {
    super(services.parser, services.engine);
  }
}

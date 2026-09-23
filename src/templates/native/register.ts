// Side-effect import for render entry points (TimelineComposition, app shell):
// lets template-host resolve `native:<id>` clips to bundled components.
import { registerNativeTemplates } from '../../template-host';
import { nativeTemplateComponent } from './components';

registerNativeTemplates(nativeTemplateComponent);

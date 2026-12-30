import './arrive'; // first, before anything reads the address
import '@fontsource/jost/300.css';
import '@fontsource/jost/400.css';
import '@fontsource/jost/500.css';
import '@fontsource/figtree/400.css';
import '@fontsource/figtree/500.css';
import '@fontsource/figtree/600.css';
import './styles/app.css';
import './old-tvs';
import { render } from 'preact';
import { App } from './App';

render(<App />, document.getElementById('app')!);

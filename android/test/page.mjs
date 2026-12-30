// Asks the page inside the TV app one question, and prints the answer. Only the test build allows it.
const [tab] = (await (await fetch('http://localhost:9222/json')).json()).filter(x => x.type === 'page');
const ws = new WebSocket(tab.webSocketDebuggerUrl), stop = setTimeout(() => process.exit(1), 10000);
ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: process.argv[2] } }));
ws.onmessage = e => { const r = JSON.parse(e.data); console.log(r.result?.result?.value ?? JSON.stringify(r)); clearTimeout(stop); ws.close(); };


// Add syncMonthOptions function
const fs = require('fs');
const file = 'assets/js/modules/electricity.js';
let content = fs.readFileSync(file, 'utf8');

// Step 1: Add syncMonthOptions call in render()
const oldRender = 'this.syncYearOptions();\\n\\n        if (this.state.filter.month === \\'ALL\\')';
const newRender = 'this.syncYearOptions();\\n        this.syncMonthOptions();\\n\\n        if (this.state.filter.month === \\'ALL\\')';
content = content.replace(oldRender, newRender);
console.log('Step 1 done');

fs.writeFileSync(file, content, 'utf8');
console.log('File saved!');


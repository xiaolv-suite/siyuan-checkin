const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', '..');

function readComponentsScss() {
    const mainPath = path.join(root, 'src', 'ui', 'components.scss');
    const main = fs.readFileSync(mainPath, 'utf8');
    const dir = path.join(root, 'src', 'ui', 'components');
    if (!fs.existsSync(dir)) return main;
    const sub = fs.readdirSync(dir)
        .filter(f => f.endsWith('.scss') && !f.startsWith('_polish-'))
        .sort()
        .map(f => fs.readFileSync(path.join(dir, f), 'utf8'))
        .join('\n');
    return main + '\n' + sub;
}

module.exports = { readComponentsScss };

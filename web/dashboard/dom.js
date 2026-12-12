{
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const ABBR = {'Battle Brawlers': 'BB', 'New Vestroia': 'NV', 'Gundalian Invaders': 'GI', 'Mechtanium Surge': 'MS'};
window.bkDom = Object.freeze({mk,seasonAbbreviations:Object.freeze(ABBR)});
}

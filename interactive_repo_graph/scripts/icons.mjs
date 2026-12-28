import * as icons from 'lucide-react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { copyFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const names =
  'Layers3 Layers Network Workflow Route GitBranch BrainCircuit Boxes BookOpen Database Bot Monitor Cog Box Search ArrowLeft ArrowRight ChevronDown ChevronUp ChevronLeft ChevronRight ChevronsLeft ChevronsRight ArrowUpRight ArrowDownRight ArrowDown ArrowUp X Plus Minus Maximize Minimize Scan Focus ZoomIn ZoomOut SlidersHorizontal ListFilter Link Link2 Share2 CircleHelp BookMarked Library ShieldCheck FileCode2 Files CodeXml PanelLeft PanelRight LayoutDashboard GitCommitHorizontal GitCompareArrows GitFork Github GraduationCap MessageSquareText Laptop PanelsTopLeft Pencil NotebookPen NotebookText StickyNote Clock3 Gauge ChartNoAxesCombined Highlighter Lightbulb Eye EyeOff KeyRound Cpu Cloud Terminal Sparkles FileText FileJson Settings Folder FolderOpen FolderTree FunctionSquare Braces SquareFunction MousePointer2 MousePointerClick SquareStack Archive Lock BadgeCheck Check CheckCheck CircleCheck CircleDashed CircleDot TriangleAlert CircleAlert FlaskConical Telescope Microscope Zap Fingerprint Sprout Leaf Flower2 Move MoveDiagonal2 Map MapPin Target Crosshair Aperture AudioLines Calculator FileSearch Compass Component Puzzle Shapes Command ExternalLink Replace Expand Shrink Undo2 RefreshCw Copy Download Upload Trash2 Ellipsis Filter ListTree ListChecks Play RotateCcw ArrowRightLeft Menu Quote ScrollText ChartSpline ChartColumn Waypoints SquareDashed SquarePen Globe Globe2 HardDrive ScanLine ScanSearch Landmark TextQuote Keyboard CornerDownRight PanelLeftClose PanelLeftOpen PanelRightClose PanelRightOpen Cable MessageCircle Shield Ban PenLine NotepadText Shapes Split Asterisk BookOpenText Sigma Timer Activity SlidersVertical History AlignLeft ClipboardCheck Milestone Tag HelpCircle Book Key'.split(
    ' ',
  );
const list = [];
for (const name of new Set(names)) {
  if (!icons[name]) {
    console.log('Missing icon', name);
    continue;
  }
  const content = renderToStaticMarkup(createElement(icons[name]))
    .replace(/^<svg[^>]+>/, '')
    .replace(/<\/svg>$/, '');
  list.push('<symbol id="' + name + '" viewBox="0 0 24 24">' + content + '</symbol>');
}
writeFileSync(
  new URL('../icons.svg', import.meta.url),
  '<svg xmlns="http://www.w3.org/2000/svg">\n' + list.join('\n') + '\n</svg>',
);
copyFileSync(
  createRequire(import.meta.url)
    .resolve('lucide-react/package.json')
    .replace('package.json', 'LICENSE'),
  new URL('../lucide-license.txt', import.meta.url),
);

# Third-party components

The project license applies to Forma's own code. Third-party packages keep their respective licenses. Install the versions in package-lock.json. Keep upstream license files and attribution when redistributing assets.

| Component | Use |
| --- | --- |
| @google/genai | Gemini client |
| Express, dotenv | HTTP application and local configuration |
| Three.js | Welcome scenes and conversation map |
| Font Awesome Free | Interface icons, fonts and styles |
| Marked, DOMPurify | Markdown rendering |
| Highlight.js and @highlightjs/cdn-assets | Code highlighting |
| KaTeX | Math rendering |

The dependency tree and resolved versions are in [package-lock.json](package-lock.json). Run `npm ls --all` after installation. Font Awesome Free uses separate terms for icons, fonts and code. See [upstream licensing](https://fontawesome.com/license/free). For each installed package consult its license and notices in node_modules before shipping a bundle. No hosted inference, external tools or paid service access is included.

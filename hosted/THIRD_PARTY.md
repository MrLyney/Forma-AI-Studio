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

### GitHub Linguist — programming language names

[Source snapshot](https://github.com/github-linguist/linguist/blob/ebda35ed17a8c60935e25f0a9845507b1417e479/lib/linguist/languages.yml)

Copyright (c) 2017 GitHub, Inc.

Permission is hereby granted, free of charge, to any person
obtaining a copy of this software and associated documentation
files (the "Software"), to deal in the Software without
restriction, including without limitation the rights to use,
copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the
Software is furnished to do so, subject to the following
conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES
OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT
HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR
OTHER DEALINGS IN THE SOFTWARE.

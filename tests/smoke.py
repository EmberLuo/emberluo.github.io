"""Build an isolated copy and exercise the blog without fetching remote resources."""

import re
from pathlib import Path
from shutil import copytree, ignore_patterns
from subprocess import run
from tempfile import TemporaryDirectory
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://blog.test'
PRICE = '预算 $100 到 $200，区间 $50-$80，执行 $ git status 与 $HOME/$USER，echo $USER@$HOST 和 $HOST-$USER'


def build(tmp):
    source = copytree(ROOT, tmp / 'source', ignore=ignore_patterns(
        '.git', '.obsidian', '.trash', '_site', '.jekyll-cache', 'tests', 'vendor'))
    posts = source / '_posts'
    (source / 'assets/images/测试 图片.svg').write_bytes((source / 'assets/mark.svg').read_bytes())
    samples = {
        'Stanford CS229/2021-01-02-补充.md': '[[链式法则与反向传播]]',
        'Stanford CS229/2021-01-01-练习.md': '练习。',
        '随笔/2021-04-01-LLM 与 GPT.md': '## 测试标题\n\n正文。',
        '2021-04-01-孤立文章.md': '一段没有标题、标签或链接的短文。',
        '随笔/2021-04-02-同名.md': '## 片段\n\n[[试写]]',
        '项目/2021-04-03-同名.md': '另一篇同名文章。',
        '语法/2021-04-05-金额.md': (
            PRICE + '，行内代码 `$a+b$`。\n\n'
            '预算 $100，见 [[试写]] 和 ==重点== #预算，另加 $200。\n\n'
            '```\n$z$ 和 $$x$$\n```'
        ),
        '语法/2021-04-06-混排.md': (
            '预算 $100，满足 $x > 0$ 且 $f(x) = x^2$；另见 $HOME 和 $a + b$。\n\n'
            '费用$50。$x^2$，费用$50。$\\alpha$，当$x$为正，$\\text{损失} = 0$。\n\n'
            '行内 $$x_i^2$$。\n\n$$\ny = 2x\n$$'
        ),
        '随笔/子目录/2021-04-04-试写.md': (
            '---\ntitle: 试写\naliases: [样稿]\n---\n'
            '[[同名#片段|同类]]，[[项目/2021-04-03-同名|跨类]]。\n\n'
            '[[../2021-04-01-LLM 与 GPT.md#测试标题|相对路径]]\n\n'
            '![[assets/images/测试 图片.svg|360]]\n\n'
            '==重点== #写作/草稿 `[[原样]]`'
        ),
    }
    for name, text in samples.items():
        target = posts / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(text + '\n', encoding='utf-8')
    run(['jekyll', 'build', '--safe', '--strict_front_matter'], cwd=source, check=True)
    site = source / '_site'
    assert not (site / 'tests').exists()
    assert not (site / 'feed.xml').exists()
    version = re.search(r'^asset_version: "([^"]+)"', (source / '_config.yml').read_text(), re.M)[1]
    home = (site / 'index.html').read_text()
    assert '<meta name="color-scheme" content="light dark">' in home
    assert f'/assets/archive.css?v={version}"' in home
    article = (site / 'mit-18-s096/01/index.html').read_text()
    for asset in ('main.css', 'main.js', 'article.js'):
        assert f'/assets/{asset}?v={version}"' in article
    assert re.search(r'/assets/network\.js\?v=([^" ]+)', article)[1] != version
    return site


def check_theme(page, color, override=None):
    page.wait_for_function('color => document.documentElement.dataset.theme === color', arg=color)
    switch = page.locator('[data-theme-switch]')
    assert switch.get_attribute('aria-pressed') == ('true' if color == 'dark' else 'false')
    assert switch.get_attribute('aria-label') == ('切换浅色模式' if color == 'dark' else '切换深色模式')
    assert page.evaluate("localStorage.getItem('ember-theme')") == override
    assert page.evaluate('getComputedStyle(document.documentElement).colorScheme') == color


def check_principles(page, width):
    root = page.locator('.principles[data-enhanced="true"]')
    assert root.locator('.principles-controls').is_visible()
    toggle = root.locator('[data-toggle]')
    assert toggle.get_attribute('data-paused') == 'true'
    current = root.locator('li[data-active] strong')
    headings = ['保持独立思考。', '培养抽象与联想能力。', '养成先预测、后验证的习惯。',
                '坚持系统学习，也坚持自由探索。', '主动创造一些限制。', '记录自己的思考过程。',
                '保护自己的好奇心和精神状态。']
    page.evaluate('document.fonts.ready')
    browse = page.locator('.browse-link')
    top = browse.bounding_box()['y']
    for i, heading in enumerate(headings, 1):
        assert current.inner_text() == heading
        assert root.locator('.principles-index').inner_text() == f'{i:02} / 07'
        assert root.locator('li:visible').count() == 1
        assert abs(browse.bounding_box()['y'] - top) <= 1
        root.locator('[data-next]').click()
    assert current.inner_text() == headings[0]
    root.locator('[data-prev]').click()
    assert current.inner_text() == headings[-1]
    page.keyboard.press('ArrowRight')
    assert current.inner_text() == headings[0]
    toggle.click()
    assert toggle.get_attribute('data-paused') == 'false'
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    if width > 650:
        box = root.bounding_box()
        assert box['x'] + box['width'] < page.locator('.plot').bounding_box()['x']


def check(browser, site, width):
    errors = []
    math_requests = []
    page = browser.new_page(viewport={'width': width, 'height': 820}, reduced_motion='reduce',
                            color_scheme='dark')
    page.set_default_timeout(5000)
    page.on('pageerror', lambda error: errors.append(str(error)))

    def serve(route):
        url = urlsplit(route.request.url)
        if 'katex' in url.path or 'mathjax' in url.path:
            math_requests.append(url.path)
            # Record render inputs without a network dependency.
            headers = {'Access-Control-Allow-Origin': '*'}
            if url.path.endswith('/katex.min.css'):
                return route.fulfill(body='', content_type='text/css', headers=headers)
            if url.path.endswith('/katex.min.js'):
                return route.fulfill(content_type='text/javascript', headers=headers, body='''
                    window.formulas = []
                    window.katex = {render(tex, el, opts) {
                        formulas.push([tex, opts.displayMode])
                        el.textContent = tex
                    }}
                ''')
        if url.hostname != 'blog.test':
            return route.abort()
        target = (site / unquote(url.path).lstrip('/')).resolve()
        if target.is_dir():
            target /= 'index.html'
        if not target.is_relative_to(site) or not target.is_file():
            errors.append(url.path)
            return route.abort()
        route.fulfill(path=target)

    page.route('**/*', serve)
    page.goto(ORIGIN + '/')
    check_principles(page, width)
    page.goto(ORIGIN + '/?course=随笔#courses')
    check_theme(page, 'dark')
    page.emulate_media(color_scheme='light')
    check_theme(page, 'light')
    page.emulate_media(color_scheme='dark')
    check_theme(page, 'dark')
    page.click('[data-theme-switch]')
    check_theme(page, 'light', 'light')
    page.reload()
    check_theme(page, 'light', 'light')
    for scheme in ('light', 'dark'):
        page.emulate_media(color_scheme=scheme)
        check_theme(page, 'light', 'light')
    page.click('[data-theme-switch]')
    check_theme(page, 'dark')
    for scheme in ('light', 'dark'):
        page.emulate_media(color_scheme=scheme)
        check_theme(page, scheme)
    rows = page.locator('.listing:visible .row')
    assert '试写' in rows.first.inner_text()
    rows.first.hover()
    assert rows.first.locator('h3').evaluate('h => getComputedStyle(h).transform') != 'none'
    href = rows.first.evaluate('a => a.href')
    page.wait_for_function('url => [...document.querySelectorAll("link[rel=prefetch]")].some(l => l.href === url)', arg=href)
    rows.first.focus()
    assert page.locator('link[rel=prefetch]').evaluate_all('(ls, u) => ls.filter(l => l.href === u).length', href) == 1
    page.fill('.query input', '样稿')
    assert rows.count() == 1
    rows.first.click()
    assert not page.locator('.quiz, .materials, script[src*="mathjax"]').count()
    assert '随笔/2021-04-02-同名/#片段' in unquote(page.get_by_text('同类', exact=True).first.get_attribute('href'))
    assert '项目/2021-04-03-同名/' in unquote(page.get_by_text('跨类', exact=True).first.get_attribute('href'))
    assert page.locator('.prose mark').inner_text() == '重点'
    assert page.locator('.prose code').inner_text() == '[[原样]]'
    assert page.locator('#backlinks .ref').count() == 2
    assert sorted(page.locator('#backlinks strong').all_inner_texts()) == ['片段', '金额']
    assert not page.locator('.open-toc').count()
    assert page.locator('.prose img').get_attribute('width') == '360'
    page.get_by_text('相对路径', exact=True).click()
    assert unquote(page.url).endswith('/随笔/2021-04-01-LLM 与 GPT/#测试标题')
    assert page.locator('h1').inner_text() == 'LLM 与 GPT'
    assert page.locator('#backlinks .ref').count() == 1
    page.click('.back')
    assert 'category=' in page.url
    page.click('.choose summary')
    page.click('.choose button[value="项目"]')
    assert '同名' in rows.first.inner_text()
    page.go_back()
    assert '试写' in rows.first.inner_text()
    page.goto(ORIGIN + '/notes/2021-04-01-孤立文章/')
    assert not page.locator('.rail').is_visible()
    assert page.locator('.prose').is_visible()
    page.goto(ORIGIN + '/notes/语法/2021-04-05-金额/')
    assert not math_requests, math_requests
    assert PRICE in page.locator('.prose').inner_text()
    assert page.locator('.prose code').first.inner_text() == '$a+b$'
    assert '$z$ 和 $$x$$' in page.locator('.prose pre').inner_text()
    assert page.locator('.prose mark').inner_text() == '重点'
    assert page.locator('.prose a').all_inner_texts() == ['试写', '#预算']
    page.goto(ORIGIN + '/notes/语法/2021-04-06-混排/')
    page.wait_for_function('() => window.formulas?.length === 9')
    assert len(math_requests) == 2, math_requests
    assert page.evaluate('window.formulas') == [
        ['x > 0', False], ['f(x) = x^2', False], ['a + b', False],
        ['x^2', False], [r'\alpha', False], ['x', False], [r'\text{损失} = 0', False],
        ['x_i^2', False], ['y = 2x', True]]
    prose = page.locator('.prose').inner_text()
    assert '$100' in prose and '$HOME' in prose and prose.count('$50') == 2
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.goto(ORIGIN + '/concepts/#雅可比矩阵')
    assert page.locator('.diagram a').count() > 0
    page.goto(ORIGIN + '/mit-18-s096/')
    assert page.locator('.back').get_attribute('href') == '/#path'
    assert page.locator('nav.booklinks a').get_attribute('href') == '/cs229/'
    page.goto(ORIGIN + '/mit-18-s096/01/')
    assert page.locator('.quiz').is_visible()
    if width < 900:
        page.click('.open-toc')
        page.locator('.toc-sheet li a').first.click()
        assert not page.locator('.toc-sheet').is_visible()
    page.goto(ORIGIN + '/')
    order = ['mit-18-s096', 'cs229', 'cs189', 'zero-to-hero', 'cs336']
    assert page.locator('.route a').evaluate_all('(a) => a.map(x=>x.pathname)') == [f'/{k}/' for k in order]
    assert page.locator('.series').evaluate_all('(a) => a.map(x=>x.dataset.series)') == order
    page.fill('.query input', 'cs229')
    assert rows.count() == 22
    assert '补充' in rows.last.inner_text()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    for key, count in [('cs229', 22), ('cs189', 26), ('zero-to-hero', 8), ('cs336', 19)]:
        page.goto(ORIGIN + f'/{key}/')
        assert page.locator('.syllabus li').count() == count
        page.locator('.entry h3 a').first.click()
        assert page.url == ORIGIN + f'/{key}/01/'
        assert page.locator('.trail a').get_attribute('href') == f'/{key}/'
        assert page.locator('.materials a').is_visible()
        page.click('.answer summary')
        assert page.locator('.answer p').is_visible()
        assert page.locator('a[rel=next]').get_attribute('href') == f'/{key}/02/'
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert page.locator('.prose a[href="/zero-to-hero/08/"]').count() == 1
    page.goto(ORIGIN + '/zero-to-hero/08/')
    assert page.locator('#backlinks a[href="/cs336/01/"]').count() == 1
    for i in (23, 26):
        page.goto(ORIGIN + f'/cs189/{i}/')
        assert page.locator('.materials a').is_visible()
        page.click('.answer summary')
        assert page.locator('.answer p').is_visible()
    assert page.locator('a[rel=next]').count() == 0
    page.goto(ORIGIN + '/cs336/')
    assert page.locator('nav.booklinks a').get_attribute('href') == '/zero-to-hero/'
    for i in (1, 2, 3):
        page.goto(ORIGIN + f'/{order[i]}/')
        links = page.locator('nav.booklinks a').evaluate_all('(a) => a.map(x=>x.pathname)')
        assert links == [f'/{order[i-1]}/', f'/{order[i+1]}/']
    page.goto(ORIGIN + '/about/')
    quotes = page.locator('.bio blockquote p')
    assert quotes.all_inner_texts() == [
        '道虽迩，不行不致，事虽小，不为不成。', '人皆知有用之用，而莫知无用之用也。']
    assert page.get_by_text('你好，我是 EmberLuo。').is_visible()
    for label in ('雅可比矩阵', '查看全部文章 →'):
        assert page.get_by_role('link', name=label).is_visible()
    size = 'p => getComputedStyle(p).fontSize'
    assert quotes.first.evaluate(size) == page.locator('.bio > p').first.evaluate(size)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')

    plain = browser.new_page(viewport={'width': width, 'height': 820}, java_script_enabled=False)
    plain.route('**/*', serve)
    plain.goto(ORIGIN + '/')
    assert plain.locator('.principles-list li:visible').count() == 7
    assert not plain.locator('.principles-controls').is_visible()
    assert plain.evaluate('document.documentElement.scrollWidth <= innerWidth')
    plain.close()

    light = browser.new_page(color_scheme='light')
    light.clock.install()
    light.route('**/*', serve)
    light.on('pageerror', lambda error: errors.append(str(error)))
    light.goto(ORIGIN + '/')
    check_theme(light, 'light')
    toggle = light.locator('.principles [data-toggle]')
    counter = light.locator('.principles-index')
    assert toggle.get_attribute('data-paused') == 'false'
    light.wait_for_function("document.querySelector('.principles-list').getAttribute('aria-live') === 'off'")
    light.clock.fast_forward(6600)
    assert counter.inner_text() == '02 / 07'
    toggle.hover()
    light.clock.fast_forward(6600)
    assert counter.inner_text() == '02 / 07'
    toggle.click()
    assert toggle.get_attribute('data-paused') == 'true'
    light.clock.fast_forward(6600)
    assert counter.inner_text() == '02 / 07'
    toggle.click()
    assert toggle.get_attribute('data-paused') == 'false'
    light.clock.fast_forward(6600)
    assert counter.inner_text() == '03 / 07'
    light.close()
    assert not errors, errors
    page.close()


if __name__ == '__main__':
    with TemporaryDirectory() as directory, sync_playwright() as pw:
        output = build(Path(directory))
        browser = pw.chromium.launch()
        for size in (1280, 375):
            check(browser, output, size)
        browser.close()
        print('Blog smoke tests passed.')

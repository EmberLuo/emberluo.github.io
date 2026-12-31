"""Build an isolated copy and exercise the blog without fetching remote resources."""

from pathlib import Path
from shutil import copytree, ignore_patterns
from subprocess import run
from tempfile import TemporaryDirectory
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://blog.test'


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
    return site


def check(browser, site, width):
    errors = []
    page = browser.new_page(viewport={'width': width, 'height': 820}, reduced_motion='reduce')
    page.set_default_timeout(5000)
    page.on('pageerror', lambda error: errors.append(str(error)))

    def serve(route):
        url = urlsplit(route.request.url)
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
    page.goto(ORIGIN + '/?course=随笔#courses')
    rows = page.locator('.listing:visible .row')
    assert '试写' in rows.first.inner_text()
    page.fill('.query input', '样稿')
    assert rows.count() == 1
    rows.first.click()
    assert not page.locator('.quiz, .materials, script[src*="mathjax"]').count()
    assert '随笔/2021-04-02-同名/#片段' in unquote(page.get_by_text('同类', exact=True).first.get_attribute('href'))
    assert '项目/2021-04-03-同名/' in unquote(page.get_by_text('跨类', exact=True).first.get_attribute('href'))
    assert page.locator('.prose mark').inner_text() == '重点'
    assert page.locator('.prose code').inner_text() == '[[原样]]'
    assert page.locator('#backlinks .ref').count() == 1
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
    page.goto(ORIGIN + '/concepts/#雅可比矩阵')
    assert page.locator('.diagram a').count() > 0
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
    for i in (1, 2, 3):
        page.goto(ORIGIN + f'/{order[i]}/')
        links = page.locator('nav.booklinks a').evaluate_all('(a) => a.map(x=>x.pathname)')
        assert links == [f'/{order[i-1]}/', f'/{order[i+1]}/']
    page.goto(ORIGIN + '/about/')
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

# AI 学习笔记

[访问博客](https://emberluo.github.io/) · [新建笔记](https://github.com/EmberLuo/emberluo.github.io/new/main/_posts) · [订阅更新](https://emberluo.github.io/feed.xml)

## 发布笔记

1. 打开 [`_posts`](./_posts)，选择 **Add file → Create new file**。
2. 文件名采用 `YYYY-MM-DD-英文短名.md`，例如 `2026-12-28-attention.md`。日期换成发布当天，使用北京时间。
3. 填写文首信息和正文，把修改提交到 `main`。GitHub Pages 会自动更新博客。

```markdown
---
title: "注意力机制的缩放因子"
categories: [模型原理]
tags: [Transformer, Attention]
---

## 问题

为什么点积需要除以键向量维度的平方根？

$$
\mathrm{Attention}(Q,K,V)=\mathrm{softmax}\left(\frac{QK^\top}{\sqrt{d_k}}\right)V
$$
```

标题必填，分类和标签可省略。段内公式用 `$$x^2$$`，独立公式的两个 `$$` 分别单独占一行。代码块可在开头的三个反引号后加语言名，例如 `python`。文中有公式时按需加载 MathJax。

把图片放进 `assets/images/` 后，可用 `![图片说明](/assets/images/example.png)` 插入正文。独立笔记按日期倒序排列，课程笔记按讲次排列。首页可按 `/` 搜索标题、分类、文首标签或日期，按 `Esc` 清空搜索。

## 双向链接

在正文里用双层方括号引用知识点或另一篇笔记。发布后，网站会找出指向它的笔记。在[知识点索引](https://emberluo.github.io/concepts/#雅可比矩阵)或被引用笔记末尾点「反向链接」，可以回到提及它的小节。

~~~markdown
在反向传播时，用到的是 [[雅可比矩阵]] 的转置。
具体计算见 [[链式法则与反向传播#products|第二讲的 VJP 例子]]。
~~~

- `[[雅可比矩阵|雅可比]]` 显示为「雅可比」，指向「雅可比矩阵」。同一小节引用多次只计一次。
- `[[链式法则与反向传播]]` 引用同名笔记。也可用不带日期和扩展名的文件名，如 `[[mit-18-s096-02#products|第二讲]]`。改标题时，文件名链接仍然有效。
- `#` 后可以填二级或三级标题的文字或 ID。在标题下一行加 `{: #products}` 就能固定小节地址。普通的站内 Markdown 链接也会生成反向链接。
- 文首的 `tags` 可为整篇文章添加知识点。正文中提到的新知识点会自动进入索引，不需要再填一次。首页在标题旁展示前两个文首标签。
- 代码和公式内的双括号保留原样。Markdown 表格里的别名分隔符要写成 `\|`。双括号由浏览器解析，想让订阅读者直接打开链接，可写 `[雅可比矩阵](/concepts/#雅可比矩阵)`。

### 补充知识点说明

文章标题和文件名优先匹配，其余双括号内容按知识点处理。没有单独说明的新词会先和同篇知识点关联。可在 [`_data/concepts.yml`](./_data/concepts.yml) 补充定义和相关概念。每对关联只填一处，反向的连线会自动出现。

~~~yaml
注意力机制:
  en: Attention
  text: 用查询与各个键的匹配程度分配权重，对相应的值向量求加权和。
  links: [Softmax, 矩阵梯度]
~~~

在知识点页按 `/` 搜索中英文名称，按回车打开第一项。点关系图上的概念可以继续查阅，浏览器的后退键可返回上一个概念。

## 维护

- [站点设置](./_config.yml) 管理标题与首页简介，[关于页](./about.md) 可直接编辑。
- [构建记录](https://github.com/EmberLuo/emberluo.github.io/actions) 可查看发布进度。
- 仓库公开，所有提交及历史都可见。请将私人草稿和密钥留在仓库之外。

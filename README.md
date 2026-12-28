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

把图片放进 `assets/images/` 后，可用 `![图片说明](/assets/images/example.png)` 插入正文。首页按日期倒序排列，可按 `/` 搜索标题、分类、标签或日期，按 `Esc` 清空搜索。

## 维护

- [站点设置](./_config.yml) 管理标题与首页简介，[关于页](./about.md) 可直接编辑。
- [构建记录](https://github.com/EmberLuo/emberluo.github.io/actions) 可查看发布进度。
- 仓库公开，所有提交及历史都可见。请将私人草稿和密钥留在仓库之外。

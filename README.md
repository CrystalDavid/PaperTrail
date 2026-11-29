# PaperTrail

PaperTrail 是一个 OpenClaw 学术插件。从一篇 PDF 出发，检索候选论文，逐条核对引用是否得到全文支持，再把原文位置和判断写入 Markdown 报告。

## 安装

在装有 OpenClaw 和 npm 的机器上执行。下面的命令把本地克隆链接为一个插件，请保留该目录。

```sh
git clone https://github.com/CrystalDavid/PaperTrail.git
cd PaperTrail
npm ci
openclaw plugins install --link .
openclaw gateway restart
```

## 使用

上传一篇 PDF，让 Agent「核验一个关键论断，列出引用论文、原文页码和支持程度，生成 Markdown 报告」。

完整工具列表、判定含义和配置见[使用指南](docs/implement.md)。

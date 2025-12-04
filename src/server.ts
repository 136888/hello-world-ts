// @ts-ignore
const http = require('http');
// @ts-ignore
const fs = require('fs');
// @ts-ignore
const path = require('path');

const PORT = 3000;

// 获取文件的MIME类型
function getMimeType(filePath: string): string {
    const ext = path.extname(filePath).toLowerCase();
    const mimeTypes: { [key: string]: string } = {
        '.html': 'text/html',
        '.css': 'text/css',
        '.js': 'application/javascript',
        '.json': 'application/json',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.gif': 'image/gif',
        '.svg': 'image/svg+xml',
        '.ico': 'image/x-icon'
    };
    return mimeTypes[ext] || 'application/octet-stream';
}

// 读取静态文件
function serveStaticFile(filePath: string, res: any) {
    // 优先从dist/public读取（编译后），如果不存在则从src/public读取（开发时）
    const distPath = path.join(__dirname, 'public', filePath);
    const srcPath = path.join(__dirname, '..', 'src', 'public', filePath);
    
    // 尝试读取dist/public，如果失败则尝试src/public
    fs.readFile(distPath, (err: any, data: Buffer) => {
        if (err) {
            // 如果dist/public不存在，尝试src/public（开发模式）
            fs.readFile(srcPath, (err2: any, data2: Buffer) => {
                if (err2) {
                    res.writeHead(404, { 'Content-Type': 'text/plain' });
                    res.end('404 Not Found');
                    return;
                }
                const mimeType = getMimeType(srcPath);
                res.writeHead(200, { 'Content-Type': mimeType });
                res.end(data2);
            });
            return;
        }
        
        const mimeType = getMimeType(distPath);
        res.writeHead(200, { 'Content-Type': mimeType });
        res.end(data);
    });
}

const server = http.createServer((req: any, res: any) => {
    // 设置CORS头
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    const url = req.url || '/';
    
    // 处理根路径和index.html
    if (url === '/' || url === '/index.html') {
        serveStaticFile('index.html', res);
    }
    // 处理CSS文件
    else if (url.startsWith('/css/')) {
        const filePath = url.substring(1); // 移除开头的 '/'
        serveStaticFile(filePath, res);
    }
    // 处理JS文件
    else if (url.startsWith('/js/')) {
        const filePath = url.substring(1); // 移除开头的 '/'
        serveStaticFile(filePath, res);
    }
    // 处理其他静态资源
    else {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('404 Not Found');
    }
});

server.listen(PORT, () => {
    console.log(`服务器运行在 http://localhost:${PORT}`);
    console.log('单词朗读软件已就绪！');
});


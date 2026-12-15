# 汉口公开地图数据

`hankou.js` 的道路、步道、兴趣点和路径均由 **© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)** 数据提取或派生，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 许可发布，不适用项目代码的 MIT 许可。坐标使用 WGS84，数组顺序为经度、纬度。文件是可离线读取的静态快照，不接收个人位置，也不从前端调用外部服务。

- 下载源：[OpenStreetMap API v0.6 /map](https://api.openstreetmap.org/api/0.6/map?bbox=114.280,30.570,114.320,30.604)，2026-12-15 10:22 UTC（北京时间 18:22）。下载与构建可在发布前一次性进行。
- 兴趣点有对应的 OSM 对象链接和路线使用的路网节点链接，详见 `stops`。街道用其中一个已有节点代表，不是行政范围或整个街段；地铁站、历史建筑展示坐标和路线上靠近它的街面节点可能相差数十米。江滩取黎黄陂路步行街沿江端附近的街侧落点，不表示已经走进江滩或正好到达正式入口。
- 候选路径仅沿 OSM 相邻节点组成的道路边。优先步行道路，其次考虑适合步行的本地道路和标注人行空间的主路；排除已知不开放、部分门禁、地下机动车隧道、未建设道路等。未额外绘制兴趣点与路网节点之间的连接线。距离按道路边的球面长度计算并四舍五入到米。没有现场核查，不能据此认定通行权、无障碍、入口开放、即时交通或真实耗时。
- 有江滩一期、二期真实范围、多段标注为堤岸的绿道及长江中心线。另绘 [OSM 河面关系 14069780](https://www.openstreetmap.org/relation/14069780) 的已取得岸线片段；没有补闭不完整的边界，也不填充虚构江面。中心线与岸线片段均按静态快照展示，不代表实地精测。本地图是现实地理资料的静态呈现，不是实景航拍。
- 数据内存形态为 `window.HankouGeodata`，导出同名 CommonJS 对象。有 8 个站点、28 对已验证路径及道路、水系等地图要素。

重建：

```sh
curl -fS 'https://api.openstreetmap.org/api/0.6/map?bbox=114.280,30.570,114.320,30.604' -o hankou.osm
python3 data/build_hankou.py hankou.osm "$(date -u +%FT%TZ)" > data/hankou.js
python3 data/check_hankou.py hankou.osm
```

上游数据会更新；如源节点或道路编号变更，或某站点缺少连通路径，需重新检查，不能用直线补齐。原始下载文件不需要部署。

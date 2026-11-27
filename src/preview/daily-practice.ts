export const fenwickStatement = String.raw`维护一个长度为 $n$ 的数组，支持给单个位置加上一个数，以及查询闭区间 $[l,r]$ 的元素和。

### 小例子

数组为 $[2,1,3,4,5]$，查询 $[2,4]$ 得到 $8$。给第 $3$ 项加 $2$ 后，再查询同一区间得到 $10$。

试着解释为什么直接维护前缀和会让单点修改变慢。`;

export const fenwickSolution = String.raw`### 思路

树状数组的第 $i$ 个节点维护长度为 $\operatorname{lowbit}(i)$ 的一段。查询时消去末尾的那一段，修改时沿被修改的位置向上更新包含它的节点。

$$\operatorname{sum}(l,r)=\operatorname{prefix}(r)-\operatorname{prefix}(l-1)$$

### C++17 实现

~~~cpp
#include <iostream>
#include <vector>

int main() {
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);
    int n, m;
    if (!(std::cin >> n >> m)) return 0;
    std::vector<long long> tree(n + 1);
    auto add = [&](int pos, long long value) {
        for (int i = pos; i <= n; i += i & -i) tree[i] += value;
    };
    auto prefix = [&](int pos) {
        long long sum = 0;
        for (int i = pos; i > 0; i -= i & -i) sum += tree[i];
        return sum;
    };
    for (int i = 1; i <= n; ++i) {
        long long value;
        std::cin >> value;
        add(i, value);
    }
    for (int i = 0; i < m; ++i) {
        int op, x;
        long long y;
        std::cin >> op >> x >> y;
        if (op == 1) add(x, y);
        else std::cout << prefix(static_cast<int>(y)) - prefix(x - 1) << '\n';
    }
}
~~~

### 自测

- 查询 $[1,1]$，检查前缀下标为 0 时返回 0。
- 同一位置连续加正数和负数，再查整段和。

每次修改和查询均为 $O(\log n)$，额外空间 $O(n)$。`;

export const dijkstraSolution = String.raw`### 用优先队列维护最短距离

队首是所有候选中距离最小的点。边权非负，因此用最短候选点继续松弛相邻边即可。如果一个点后来找到了更短的路，旧的候选也可能留在堆里，出队时要跳过。

### C++17 核心模板

~~~cpp
#include <functional>
#include <queue>
#include <utility>
#include <vector>

using Edge = std::pair<int, int>; // 终点、边权

std::vector<long long> dijkstra(const std::vector<std::vector<Edge>>& graph, int start) {
    constexpr long long inf = 1LL << 60;
    using State = std::pair<long long, int>;
    std::priority_queue<State, std::vector<State>, std::greater<State>> queue;
    std::vector<long long> dist(graph.size(), inf);
    dist[start] = 0;
    queue.emplace(0, start);
    while (!queue.empty()) {
        const auto [cost, node] = queue.top();
        queue.pop();
        if (cost != dist[node]) continue;
        for (const auto [next, weight] : graph[node]) {
            if (cost + weight >= dist[next]) continue;
            dist[next] = cost + weight;
            queue.emplace(dist[next], next);
        }
    }
    return dist;
}
~~~

### 易错点

- 有向图只添加给定方向的边。
- 存在重边时，每条边都参与松弛。
- 构造三条边 $1\to 2$（10）、$1\to 3$（1）、$3\to 2$（2）。从 1 出发到 2 的答案是 3，可以检查旧堆元素是否正确跳过。`;

// Offsets keep historical entries available across calendar months.
export const earlierDailyPractice = [
  [-16, "P4568", "在航线图上找费用最低的路线，允许免费乘坐有限次数的航班。", "把已用免费次数加入状态。每条边对应付费同层转移和免费跨层转移，随后在扩展图上跑最短路。"],
  [-19, "P1551", "已知若干亲属关系，回答两个人是否属于同一组。", "用并查集维护连通分量。先处理所有合并，查询只比较两人的代表元。"],
  [-21, "P2678", "移走至多指定数量的石头，最大化跳跃过程中的最短一步。", "二分最短步长。向前贪心保留满足距离的石头，最后单独检查与固定终点的距离。"],
  [-23, "P1873", "选择锯木高度，在取得足够木材的前提下使切割高度最大。", "锯得越高，得到的总长度越少。用 64 位整数累计高出切割线的长度，并二分最高可行高度。"],
  [-24, "P2249", "在有序序列中查找指定值第一次出现的位置。", "找第一个大于等于目标的下标，随后检查是否越界或与目标不相等。重复值和找不到要分别测试。"],
  [-27, "P8218", "多次查询一个不变数组的区间和。", "令 $S_0=0$，对所有位置计算前缀和 $S_i$。回答 $[l,r]$ 时输出 $S_r-S_{l-1}$。"],
  [-29, "P1540", "按顺序处理访问请求，统计容量受限的先进先出缓存需要读取多少次。", "命中时保留队列顺序。缺失时加入队尾，若缓存满则移除队首并同步更新存在标记。"],
  [-32, "P1449", "计算带分隔符的后缀表达式。", "读到数字入栈。运算符弹出两个数，先弹出的是右操作数。用 `8 2 -` 检查减法顺序。"],
  [-34, "P1059", "去掉重复数字，再从小到大输出。", "先排序，再扫描相邻项或使用 `std::unique`。输出数量时使用去重后的长度。"],
  [-36, "P1177", "将一组整数按非递减顺序排列。", "可以用 `std::sort`，也可手写归并排序对比。全相等、倒序和只有一个元素是有用的自测输入。"],
] as const;

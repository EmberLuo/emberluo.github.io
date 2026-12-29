(() => {
  // Each variant returns the prompt, an integer answer, the reasoning and a section ID.
  const questions = [
    [
      (a,b) => [`f(x,y) = x² + y²。从 (${a}, ${b}) 出发，沿 (1, −1) 走 t 倍。在 t = 0 时，f 对 t 的导数是多少？`,2*(a-b),
        `把 (x,y) 换成 (${a}+t, ${b}−t)。展开两个平方，t 的系数是 2×${a} − 2×${b}。`,'norm'],
      (a,b) => [`F(x,y) = (x² + y, xy)。在 (${a}, ${b}) 处，雅可比矩阵的行列式是多少？`,2*a*a-b,
        `两行分别是 (2x, 1) 和 (y, x)。行列式为 2x² − y，代入得到 2×${a}² − ${b}。`,'jacobian']
    ], [
      (a,b) => [`J 的两行是 (1, ${a}) 和 (${b}, 0)。给定列向量 v = (2, 1)ᵀ，Jv 的第一项是多少？`,2+a,
        `取 J 的第一行与 v 做内积，得到 1×2 + ${a}×1。`,'products'],
      (a,b) => [`J 的两行是 (1, ${a}) 和 (${b}, 0)。上游梯度为 (2, 1)，反向传播得到的输入梯度第一项是多少？`,2+b,
        `上游行向量左乘 J。第一项用 J 的第一列，得到 2×1 + 1×${b}。`,'products']
    ], [
      (a,b) => [`矩阵 A 的两行是 (1, ${a}) 和 (${b}, 0)。按列堆叠后，vec(A) 的第二项是多少？`,b,
        `先读完第一列，再读第二列，得到 (1, ${b}, ${a}, 0)ᵀ。`,'kron'],
      (a,b) => [`取 f(x) = x³，在 x = ${a} 处用步长 h = ${b} 做中心差分。差分值比真实导数大多少？`,b*b,
        `展开两侧的立方，相减后除以 2h，结果是 3x² + h²。减去 3x² 后剩下 ${b}²。`,'difference']
    ], [
      (a,b) => [`用牛顿法解 x² = ${a*(a+2*b)}。初值 x₀ = ${a}，迭代一次后的 x₁ 是多少？`,a+b,
        `令 f(x) = x² − ${a*(a+2*b)}。用 x₀ − f(x₀)/f′(x₀)，得到 ${a} − (−${2*a*b})/${2*a}。`,'newton'],
      (a,b) => [`y = Wx，x = (${a}, 1)ᵀ，损失对 y 的梯度为 (1, ${b})ᵀ。损失对 W 第 2 行第 1 列元素的偏导是多少？`,a*b,
        `这个权重只影响 y 的第二项。将上游梯度第二项 ${b} 乘以输入第一项 ${a}。`,'frobenius']
    ], [
      (a,b) => [`A(0) = I，A′(0) 第 1 行第 2 列是 ${a}。A(t) 的逆矩阵在 0 处的导数，同一位置是多少？`,-a,
        '对 A A⁻¹ = I 求导。代入 A = I 后，两项之和为零，所以逆矩阵的导数等于 −A′。','inverse'],
      (a,b) => [`A(t) 是对角矩阵，对角元是 1 + ${a}t 和 1 + ${b}t。det A(t) 在 0 处的导数是多少？`,a+b,
        `两个对角元相乘，常数项是 1，一次项系数是 ${a} + ${b}。二次项在 0 处的导数为零。`,'det']
    ], [
      (a,b) => [`y′ = p y，y(0) = ${a}。当 p = 0 时，y(${b}) 对 p 的偏导是多少？`,a*b,
        `解为 y(t) = ${a} exp(pt)。先对 p 求导，再令 p = 0，得到 ${a}t，最后代入 t = ${b}。`,'sensitivity'],
      (a,b) => [`终端损失为 (y(T) − ${a})²。若 y(T) = ${b}，取伴随变量终值为损失对终态的导数，终值是多少？`,2*(b-a),
        `对终态求导得到 2(y(T) − ${a})，再代入 ${b}。`,'adjoint-ode']
    ], [
      (a,b) => [`X 以概率 p 取 ${a}，否则取 ${b}。E[X] 对 p 的导数是多少？`,a-b,
        `把期望写成 ${a}p + ${b}(1−p)。两项的权重都随 p 变化，求导得到 ${a} − ${b}。`,'bernoulli'],
      (a,b) => [`f(x,y) = ${a}x² − ${b}y²。原点处 Hessian 的行列式是多少？`,-4*a*b,
        `混合偏导为零，对角元分别为 ${2*a} 和 −${2*b}。乘积为负，原点是鞍点。`,'saddle']
    ], [
      (a,b) => [`实对称矩阵 A(t) 在 t = 0 处有一个单特征值，对应单位特征向量 (0, 1)ᵀ。A′(0) 的对角元是 ${a} 和 ${b}。该特征值在 0 处的导数是多少？`,b,
        '特征值的导数是 qᵀA′q。q 为第二个标准基向量，乘积取出第二个对角元。','eigen'],
      (a,b) => [`二分类 Softmax 输出为 (0.5, 0.5)，损失对两个输出的偏导分别是 ${4*a} 和 ${4*b}。损失对第一个 logit 的偏导是多少？`,a-b,
        `对第一个 logit 求导时，两个概率的导数分别为 1/4 和 −1/4。按链式法则得到 (${4*a} − ${4*b})/4。`,'softmax']
    ]
  ]
  for (const panel of document.querySelectorAll('.quiz')) {
    const variants = questions[Number(panel.dataset.lecture)-1]
    if (!variants) continue
    const form = panel.querySelector('form')
    const input = form.querySelector('input')
    const feedback = form.querySelector('[role=status]')
    const reference = form.querySelector('a')
    let index = Math.floor(Math.random()*variants.length)
    let question
    function clear() {
      feedback.textContent = ''
      reference.hidden = true
    }
    function next() {
      const a = 2 + Math.floor(5*Math.random())
      const b = 2 + (a-1 + Math.floor(4*Math.random()))%5
      question = variants[index](a,b)
      index = (index+1)%variants.length
      form.querySelector('.prompt').textContent = question[0]
      input.value = ''
      reference.href = panel.dataset.url + '#' + question[3]
      clear()
    }
    form.addEventListener('submit', event => {
      event.preventDefault()
      const value = input.value.trim().normalize('NFKC').replace('−','-')
      if (!/^[+-]?[0-9]+(?:[.]0+)?$/.test(value)) {
        feedback.textContent = '请填入计算得到的整数，可以带负号。'
        return
      }
      const correct = Number(value) === question[1]
      feedback.textContent = (correct ? '答对了。' : '再检查一下计算。') + question[2] + ' 结果是 ' + question[1] + '。'
      reference.hidden = false
    })
    input.addEventListener('input',clear)
    form.querySelector('.another').onclick = () => { next(); input.focus() }
    next()
    panel.hidden = false
  }
})()

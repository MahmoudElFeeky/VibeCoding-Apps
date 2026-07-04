# QuickSort Lab & Sorting Visualizer

This project provides an implementation, optimization, benchmarking, and real-time visualization of the **QuickSort** algorithm alongside other standard sorting algorithms like **MergeSort** and **HeapSort**.

---

## 1. QuickSort Explanation

QuickSort is an efficient, comparison-based, divide-and-conquer sorting algorithm.

### How It Works:
1. **Choose a Pivot:** Pick an element from the array to act as the "pivot".
2. **Partitioning:** Reorder the array so that all elements with values less than the pivot come before the pivot, and elements greater than the pivot come after it.
3. **Recursion:** Recursively apply the sorting steps to the left and right sub-arrays.

---

## 2. Implementations & Optimizations

We implemented 5 variations of QuickSort in `quicksort.py`:

1. **Simple Recursive (Out-of-place):** Clear, easy-to-read Python implementation using list comprehensions.
2. **Standard In-place (Lomuto Partition):** Memory-efficient in-place implementation using the Lomuto partition scheme.
3. **Optimized QuickSort (Median-of-Three & Hybrid):**
   - **Median-of-Three:** Eliminates the worst-case execution time ($O(n^2)$) on already sorted or reversed inputs.
   - **Hybrid Sorting:** Switches to **Insertion Sort** when partitions become small (10 elements or fewer) to reduce recursion overhead.
   - **Tail-Recursion:** Guarantees $O(\log n)$ call stack space by recursing into the smaller partition first.
4. **Iterative QuickSort:** Uses an explicit auxiliary stack to avoid Python's recursion limit.
5. **Parallel QuickSort:** Uses a shared `ThreadPoolExecutor` to speed up partitioning across multiple CPU threads.

---

## 3. Complexity & Algorithm Comparison

| Algorithm | Best-Case Time | Average-Case Time | Worst-Case Time | Space Complexity | Stability |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **QuickSort (Standard)** | $O(n \log n)$ | $O(n \log n)$ | $O(n^2)$ | $O(\log n)$ | No |
| **QuickSort (Optimized)** | $O(n \log n)$ | $O(n \log n)$ | $O(n \log n)$ | $O(\log n)$ | No |
| **MergeSort** | $O(n \log n)$ | $O(n \log n)$ | $O(n \log n)$ | $O(n)$ | Yes |
| **HeapSort** | $O(n \log n)$ | $O(n \log n)$ | $O(n \log n)$ | $O(1)$ | No |
| **Python `sorted()` (Timsort)** | $O(n)$ | $O(n \log n)$ | $O(n \log n)$ | $O(n)$ | Yes |

---

## 4. Benchmark Results

Below are the benchmark execution times (averaged over 3 runs) for sorting **3,000 elements**:

| Algorithm | Random | Sorted | Reverse | Duplicates |
| :--- | :--- | :--- | :--- | :--- |
| **Recursive Simple** | 2.148 ms | 2.505 ms | 3.197 ms | 1.764 ms |
| **Recursive In-place** | 2.213 ms | *Recursion Limit* | *Recursion Limit* | *Recursion Limit* |
| **Optimized In-place** | 2.302 ms | 1.636 ms | 1.763 ms | 1.624 ms |
| **Iterative In-place** | 3.250 ms | 343.344 ms | 308.204 ms | 208.683 ms |
| **Parallel QuickSort** | **11.236 ms** | **5.342 ms** | **5.568 ms** | **5.302 ms** |
| **MergeSort** | 3.864 ms | 3.518 ms | 3.424 ms | 3.633 ms |
| **HeapSort** | 6.840 ms | 6.643 ms | 6.541 ms | 6.402 ms |
| **Built-in `sorted()`** | 0.278 ms | 0.074 ms | 0.073 ms | 0.177 ms |

---

## 5. Web Interface & Visualizer

A local Flask web application provides a visual sorting environment:
- **Interactive Visualizer:** Watch elements sort in real-time with color legends.
- **Preset Generators:** Generate Random, Sorted, Reverse Sorted, or Duplicate arrays dynamically.
- **Custom Input:** Input custom numeric values.
- **Performance Benchmarks:** Compare sorting times across algorithms directly from the web interface.

---

## 6. How to Run

### Installation
Install Flask:
```bash
pip install flask
```

### Running Unit Tests
Validate sorting correctness:
```bash
python -m unittest test_quicksort.py
```

### Running Benchmarks
Print the benchmarking report to the terminal:
```bash
python benchmarks.py
```

### Launching the Web Visualizer
Start the Flask development server:
```bash
python app.py
```
Open your browser and navigate to: [http://127.0.0.1:5000](http://127.0.0.1:5000)

import time
import random
import sys
from quicksort import (
    quicksort_recursive_simple,
    quicksort_recursive,
    quicksort_optimized,
    quicksort_iterative,
    quicksort_parallel
)
from algorithms import mergesort, heapsort

# Set recursion depth slightly higher but keep it realistic to show limits
sys.setrecursionlimit(2000)

def run_benchmark(sort_fn, arr):
    # Make a copy to avoid sorting the original array in place
    arr_copy = arr.copy()
    
    start_time = time.perf_counter()
    try:
        sort_fn(arr_copy)
        end_time = time.perf_counter()
        return (end_time - start_time) * 1000  # Convert to milliseconds
    except RecursionError:
        return "RecursionError"
    except Exception as e:
        return f"Error: {str(e)}"

def generate_datasets(size):
    return {
        "Random": [random.randint(-10000, 10000) for _ in range(size)],
        "Sorted": list(range(size)),
        "Reverse": list(range(size, 0, -1)),
        "Duplicates": [random.choice([1, 2, 3, 4, 5]) for _ in range(size)]
    }

def main():
    sizes = [100, 500, 1000, 3000]
    algorithms = [
        ("Recursive Simple", quicksort_recursive_simple),
        ("Recursive In-place", quicksort_recursive),
        ("Optimized In-place", quicksort_optimized),
        ("Iterative In-place", quicksort_iterative),
        ("Parallel QuickSort", quicksort_parallel),
        ("MergeSort", mergesort),
        ("HeapSort", heapsort),
        ("Built-in sorted()", sorted)
    ]
    
    print("# Benchmarking Sorting Algorithms (Execution time in ms)")
    print("This table shows the execution time of various sorting algorithms on different array types and sizes.\n")
    
    for size in sizes:
        print(f"## Dataset Size: {size}")
        print(f"| Algorithm | Random | Sorted | Reverse | Duplicates |")
        print(f"| :--- | :--- | :--- | :--- | :--- |")
        
        datasets = generate_datasets(size)
        
        for name, sort_fn in algorithms:
            results = {}
            for dtype, data in datasets.items():
                # We repeat and average over 3 runs to get stable numbers
                runs = []
                for _ in range(3):
                    val = run_benchmark(sort_fn, data)
                    if isinstance(val, str):
                        runs.append(val)
                        break
                    runs.append(val)
                
                if "RecursionError" in runs:
                    results[dtype] = "Recursion Limit"
                elif any(isinstance(r, str) for r in runs):
                    results[dtype] = "Error"
                else:
                    avg_time = sum(runs) / len(runs)
                    results[dtype] = f"{avg_time:.3f} ms"
            
            print(f"| {name} | {results['Random']} | {results['Sorted']} | {results['Reverse']} | {results['Duplicates']} |")
        print("\n")

if __name__ == "__main__":
    main()

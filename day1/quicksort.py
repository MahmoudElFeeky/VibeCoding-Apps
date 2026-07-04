import random
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor

# Insertion sort helper for hybrid sorting
def insertion_sort(arr, low, high):
    for i in range(low + 1, high + 1):
        key = arr[i]
        j = i - 1
        while j >= low and arr[j] > key:
            arr[j + 1] = arr[j]
            j -= 1
        arr[j + 1] = key

# Helper for median of three pivot selection
def median_of_three(arr, low, high):
    mid = (low + high) // 2
    # Sort low, mid, high elements
    if arr[low] > arr[mid]:
        arr[low], arr[mid] = arr[mid], arr[low]
    if arr[low] > arr[high]:
        arr[low], arr[high] = arr[high], arr[low]
    if arr[mid] > arr[high]:
        arr[mid], arr[high] = arr[high], arr[mid]
    # Swap median to the end (high) so it can be used as pivot in normal partition logic
    arr[mid], arr[high] = arr[high], arr[mid]
    return arr[high]

def partition(arr, low, high):
    # Standard Lomuto partition scheme with pivot at high
    pivot = arr[high]
    i = low - 1
    for j in range(low, high):
        if arr[j] <= pivot:
            i += 1
            arr[i], arr[j] = arr[j], arr[i]
    arr[i + 1], arr[high] = arr[high], arr[i + 1]
    return i + 1

# 1. Standard Recursive QuickSort (Simple)
def quicksort_recursive_simple(arr):
    """Simple out-of-place QuickSort using list comprehensions."""
    if len(arr) <= 1:
        return arr
    pivot = arr[len(arr) // 2]
    left = [x for x in arr if x < pivot]
    middle = [x for x in arr if x == pivot]
    right = [x for x in arr if x > pivot]
    return quicksort_recursive_simple(left) + middle + quicksort_recursive_simple(right)

# 2. In-place Recursive QuickSort
def quicksort_recursive(arr):
    """In-place recursive quicksort wrapper."""
    _quicksort_recursive_helper(arr, 0, len(arr) - 1)
    return arr

def _quicksort_recursive_helper(arr, low, high):
    if low < high:
        p = partition(arr, low, high)
        _quicksort_recursive_helper(arr, low, p - 1)
        _quicksort_recursive_helper(arr, p + 1, high)

# 3. Optimized QuickSort (In-place, Hybrid with Insertion Sort and Median-of-Three pivot)
def quicksort_optimized(arr):
    """Optimized quicksort using Median-of-Three pivot and falling back to Insertion Sort for small partitions."""
    _quicksort_optimized_helper(arr, 0, len(arr) - 1)
    return arr

def _quicksort_optimized_helper(arr, low, high, threshold=10):
    while low < high:
        # For small partitions, use insertion sort which is faster due to less overhead
        if high - low + 1 <= threshold:
            insertion_sort(arr, low, high)
            break
        else:
            # Select median-of-three pivot
            median_of_three(arr, low, high)
            p = partition(arr, low, high)
            
            # Tail recursion optimization: recurse into the smaller partition
            # and loop for the larger partition to minimize stack depth
            if p - low < high - p:
                _quicksort_optimized_helper(arr, low, p - 1, threshold)
                low = p + 1
            else:
                _quicksort_optimized_helper(arr, p + 1, high, threshold)
                high = p - 1

# 4. Iterative QuickSort (In-place, using an explicit stack)
def quicksort_iterative(arr):
    """In-place iterative quicksort using a stack to avoid recursion limit issues."""
    low = 0
    high = len(arr) - 1
    if low >= high:
        return arr
    
    # Create an auxiliary stack
    size = high - low + 1
    stack = [0] * size
    
    top = -1
    
    # Push initial values of low and high to stack
    top += 1
    stack[top] = low
    top += 1
    stack[top] = high
    
    # Keep popping from stack while it is not empty
    while top >= 0:
        # Pop high and low
        high = stack[top]
        top -= 1
        low = stack[top]
        top -= 1
        
        # Set pivot element at its correct position in sorted array
        p = partition(arr, low, high)
        
        # If there are elements on left side of pivot, then push left side to stack
        if p - 1 > low:
            top += 1
            stack[top] = low
            top += 1
            stack[top] = p - 1
            
        # If there are elements on right side of pivot, then push right side to stack
        if p + 1 < high:
            top += 1
            stack[top] = p + 1
            top += 1
            stack[top] = high
            
    return arr

# 5. Parallel QuickSort
def quicksort_parallel(arr):
    """
    Parallel QuickSort implementation using ThreadPoolExecutor.
    Splits the array into partitions and processes the larger chunks in parallel
    using a shared thread pool, then merges them back.
    """
    if len(arr) <= 1000:
        # For smaller arrays, thread spawning and task submission overhead makes parallel sort slower.
        return quicksort_optimized(arr.copy())
    
    # Use a single ThreadPoolExecutor at the top level and pass it to helpers
    with ThreadPoolExecutor(max_workers=4) as executor:
        return _quicksort_parallel_helper(arr, executor, depth=0, max_depth=3)

def _quicksort_parallel_helper(arr, executor, depth=0, max_depth=3):
    if len(arr) <= 1:
        return arr
    if depth >= max_depth:
        # Fall back to serialized optimized sort
        return quicksort_optimized(arr.copy())
    
    pivot = arr[len(arr) // 2]
    left = [x for x in arr if x < pivot]
    middle = [x for x in arr if x == pivot]
    right = [x for x in arr if x > pivot]
    
    # Run partitions in parallel threads using the shared executor
    future_left = executor.submit(_quicksort_parallel_helper, left, executor, depth + 1, max_depth)
    future_right = executor.submit(_quicksort_parallel_helper, right, executor, depth + 1, max_depth)
    
    sorted_left = future_left.result()
    sorted_right = future_right.result()
        
    return sorted_left + middle + sorted_right

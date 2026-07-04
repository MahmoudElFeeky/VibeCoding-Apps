from flask import Flask, request, jsonify, render_template
import time
import sys
import os

# Adjust path to import from local directory if needed
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from quicksort import (
    quicksort_recursive_simple,
    quicksort_recursive,
    quicksort_optimized,
    quicksort_iterative,
    quicksort_parallel
)
from algorithms import mergesort, heapsort

app = Flask(__name__)

# Dictionary of sorting algorithms
ALGORITHMS = {
    "quicksort_recursive_simple": quicksort_recursive_simple,
    "quicksort_recursive": quicksort_recursive,
    "quicksort_optimized": quicksort_optimized,
    "quicksort_iterative": quicksort_iterative,
    "quicksort_parallel": quicksort_parallel,
    "mergesort": mergesort,
    "heapsort": heapsort,
    "builtin": sorted
}

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/sort', methods=['POST'])
def api_sort():
    data = request.get_json() or {}
    arr = data.get('array', [])
    algorithm = data.get('algorithm', 'quicksort_optimized')
    
    if not isinstance(arr, list):
        return jsonify({"error": "Array must be a list of numbers"}), 400
        
    # Check if elements are numeric
    try:
        arr = [float(x) for x in arr]
    except ValueError:
        return jsonify({"error": "All array elements must be numbers"}), 400
        
    if algorithm not in ALGORITHMS:
        return jsonify({"error": f"Unknown algorithm. Choose from: {list(ALGORITHMS.keys())}"}), 400
        
    sort_fn = ALGORITHMS[algorithm]
    arr_copy = arr.copy()
    
    start_time = time.perf_counter()
    try:
        # Sort using Python backend
        sorted_arr = sort_fn(arr_copy)
        # Handle cases where in-place sort returns None (though we wrapped them to return the array)
        if sorted_arr is None:
            sorted_arr = arr_copy
        end_time = time.perf_counter()
        time_ms = (end_time - start_time) * 1000
        
        return jsonify({
            "sorted_array": sorted_arr,
            "execution_time_ms": time_ms,
            "original_size": len(arr),
            "algorithm": algorithm
        })
    except RecursionError:
        return jsonify({"error": "Recursion limit exceeded on the backend. Try a smaller array or optimized/iterative algorithms."}), 500
    except Exception as e:
        return jsonify({"error": f"An error occurred: {str(e)}"}), 500

if __name__ == '__main__':
    # Run server on port 5000
    app.run(debug=True, port=5000)

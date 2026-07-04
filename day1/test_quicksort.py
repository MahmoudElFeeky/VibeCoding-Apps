import unittest
import random
from quicksort import (
    quicksort_recursive_simple,
    quicksort_recursive,
    quicksort_optimized,
    quicksort_iterative,
    quicksort_parallel
)
from algorithms import mergesort, heapsort

class TestSortingAlgorithms(unittest.TestCase):

    def setUp(self):
        # We will test all implemented algorithms
        self.algorithms = [
            ("QuickSort Recursive Simple", quicksort_recursive_simple),
            ("QuickSort Recursive", quicksort_recursive),
            ("QuickSort Optimized", quicksort_optimized),
            ("QuickSort Iterative", quicksort_iterative),
            ("QuickSort Parallel", quicksort_parallel),
            ("MergeSort", mergesort),
            ("HeapSort", heapsort)
        ]

    def test_empty_array(self):
        for name, sort_fn in self.algorithms:
            with self.subTest(algorithm=name):
                arr = []
                result = sort_fn(arr)
                self.assertEqual(result, [])

    def test_single_element(self):
        for name, sort_fn in self.algorithms:
            with self.subTest(algorithm=name):
                arr = [42]
                result = sort_fn(arr.copy())
                self.assertEqual(result, [42])

    def test_already_sorted(self):
        for name, sort_fn in self.algorithms:
            with self.subTest(algorithm=name):
                arr = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
                result = sort_fn(arr.copy())
                self.assertEqual(result, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])

    def test_reverse_sorted(self):
        for name, sort_fn in self.algorithms:
            with self.subTest(algorithm=name):
                arr = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]
                result = sort_fn(arr.copy())
                self.assertEqual(result, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])

    def test_duplicates(self):
        for name, sort_fn in self.algorithms:
            with self.subTest(algorithm=name):
                arr = [3, 1, 4, 1, 5, 9, 2, 6, 5, 3, 5]
                result = sort_fn(arr.copy())
                self.assertEqual(result, sorted(arr))

    def test_floats_and_negatives(self):
        for name, sort_fn in self.algorithms:
            with self.subTest(algorithm=name):
                arr = [-3, 2.5, 0, -1.2, 5.8, -10, 4.4]
                result = sort_fn(arr.copy())
                self.assertEqual(result, sorted(arr))

    def test_large_random(self):
        # We test on size 500. Parallel uses copy or fallback, let's test it on a medium size
        arr = [random.randint(-1000, 1000) for _ in range(500)]
        expected = sorted(arr)
        for name, sort_fn in self.algorithms:
            with self.subTest(algorithm=name):
                result = sort_fn(arr.copy())
                # Parallel quicksort might return a new list, others sort in-place,
                # we just compare the returned list.
                self.assertEqual(result, expected)

if __name__ == '__main__':
    unittest.main()

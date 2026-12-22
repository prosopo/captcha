;; Asks for 128 MB more memory and reports whether it got it; the provider caps it at 64 MB.
(module
  (memory (export "memory") 1 4096)
  (data (i32.const 0) "{\"decision\":\"deny\",\"reason\":\"grew\"}")
  (data (i32.const 64) "{\"decision\":\"deny\",\"reason\":\"capped\"}")
  (func (export "dm_alloc") (param i32) (result i32) (i32.const 1024))
  (func (export "decide") (param i32 i32) (result i64)
    (if (result i64) (i32.eq (memory.grow (i32.const 2048)) (i32.const -1))
      (then (i64.or (i64.shl (i64.const 64) (i64.const 32)) (i64.const 37)))
      (else (i64.const 35)))))

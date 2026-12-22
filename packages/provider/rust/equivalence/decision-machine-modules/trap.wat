;; A callModule module whose evaluation traps on input that starts with "!", and counts its
;; calls otherwise, so a rebuilt instance shows as a reset count.
(module
  (memory (export "memory") 1)
  (global $calls (mut i32) (i32.const 0))
  (data (i32.const 0) "0123456789")
  (func (export "dm_alloc") (param i32) (result i32) (i32.const 1024))
  (func (export "dm_free") (param i32 i32))
  (func (export "dm_evaluate") (param $ptr i32) (param $len i32) (result i64)
    (if (i32.eq (i32.load8_u (local.get $ptr)) (i32.const 33)) (then unreachable))
    (global.set $calls (i32.add (global.get $calls) (i32.const 1)))
    (i64.or (i64.shl (i64.extend_i32_u (i32.rem_u (global.get $calls) (i32.const 10))) (i64.const 32)) (i64.const 1))))

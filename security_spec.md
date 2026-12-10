# Спецификация безопасности Firestore (Phase 0)

## 1. Инварианты данных
1. Все документы принадлежат конкретному аутентифицированному пользователю с подтверждённым email (`request.auth.token.email_verified == true`), и `ownerId` / `uid` строго совпадает с `request.auth.uid` и сегментом пути `{userId}`.
2. Любой поддокумент (`wallets`, `categories`, `budgets`, `transactions`) не может существовать без родительского документа `/users/{userId}` (проверяется через `exists(...) || existsAfter(...)`).
3. Бюджет (`budgets`) может ссылаться только на существующую категорию пользователя `/users/{userId}/categories/{categoryId}`.
4. Транзакция (`transactions`) может ссылаться только на существующий кошелёк пользователя `/users/{userId}/wallets/{walletId}`. Для переводов `toWalletId` должен быть непустым существующим кошельком и отличаться от `walletId`. Для доходов и расходов `categoryId` должен быть непустым существующим документом категории.
5. Временные метки `createdAt` (при создании) и `updatedAt` (при создании и обновлении) обязаны равняться `request.time`. Поля `createdAt` и `ownerId` неизменяемы после создания.
6. Строго ограничены типы, перечисления (`enum`), регулярные выражения и максимальная длина всех строк и чисел. Лишние поля (Shadow Fields) запрещены через `hasOnly`.

## 2. Тестовые атаки ("Dirty Dozen")
1. Неаутентифицированный запрос на чтение `/users/u1/transactions/tx1` -> `PERMISSION_DENIED`.
2. Аутентифицированный пользователь `u2` пытается прочитать или пролистать `/users/u1/wallets` -> `PERMISSION_DENIED`.
3. Пользователь с `email_verified: false` пытается создать кошелёк -> `PERMISSION_DENIED`.
4. Подмена `ownerId`: пользователь `u1` создаёт транзакцию в `/users/u1/transactions/tx1` с `ownerId: "u2"` -> `PERMISSION_DENIED`.
5. Shadow field при создании: передача лишнего поля `isAdmin: true` -> `PERMISSION_DENIED`.
6. Shadow update: обновление кошелька с добавлением неразрешённого поля `ownerId` или `extraFlag` -> `PERMISSION_DENIED`.
7. Отравление ID документа: создание кошелька с ID длиннее 128 символов или со спецсимволами `../../etc` -> `PERMISSION_DENIED`.
8. Подделка серверного времени: передача клиентского `createdAt` вместо `serverTimestamp()` -> `PERMISSION_DENIED`.
9. Сиротская запись бюджета: создание бюджета с несуществующим `categoryId` -> `PERMISSION_DENIED`.
10. Отрицательная или нулевая сумма транзакции (`amount: -500` или `amount: 0`) -> `PERMISSION_DENIED`.
11. Неверный формат даты (`date: "12.10.2026"` вместо `YYYY-MM-DD`) или строка комментария > 200 символов -> `PERMISSION_DENIED`.
12. Перевод самому себе (`type: "transfer", walletId: "w1", toWalletId: "w1"`) -> `PERMISSION_DENIED`.

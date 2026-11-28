# Источники данных и лицензии

## Каталог Open Food Facts

Файл `public/catalog/products.json` содержит производную выборку базы **© Open Food Facts contributors**, распространяемую на условиях **Open Database License 1.0**. Снимок от 28 ноября 2026 года включает 24 740 записей с названием, штрихкодом, калорийностью и тремя макронутриентами. Продукты отобраны по рынку России, русскому названию или языку, а также по российскому диапазону EAN в сочетании с кириллицей. [Исходный снимок](https://huggingface.co/datasets/openfoodfacts/product-database/tree/627e8addc608204a334d77d26462b9133598bca0) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)

Восьмое поле строки задаёт единицу. Отсутствующее поле означает 100 г, значение `мл` — 100 мл, а `?` предлагает пользователю свериться с упаковкой. Метод отбора и пересчёта, количество карточек по единицам и подтверждённые исправления приведены в [метаданных выборки](public/catalog/meta.json).

## Остальные продукты

| Набор | Состав и происхождение |
| --- | --- |
| [Продукты производителей](public/selection.json) | 16 карточек. В поле `url` каждой записи указан производитель. Названия брендов и продуктов принадлежат их правообладателям. |
| [Базовые ингредиенты](public/basics.json) | 19 карточек USDA FoodData Central, SR Legacy, и одна карточка отварного куриного филе из норвежской таблицы Matvaretabellen. В каждой записи есть ссылка на источник. |

U.S. Department of Agriculture, Agricultural Research Service публикует данные FoodData Central под CC0 1.0. В USDA показатель общих углеводов включает клетчатку. [FoodData Central](https://fdc.nal.usda.gov/) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)

Источник карточки отварного куриного филе — Norwegian Food Composition Table (Matvaretabellen). [Карточка ингредиента](https://www.matvaretabellen.no/kylling-filet-kokt/) · [Сведения об использовании таблицы](https://www.matvaretabellen.no/en/api/)

Данные дополнительного каталога приложение получает по запросу через API perek.us. Рядом с результатом отображается ссылка на источник. [Условия perek.us](https://perek.us/developers)

## Оформление и программные компоненты

- Inter и Spectral распространяются под SIL Open Font License 1.1. [Лицензия Inter](public/fonts/inter-OFL.txt) · [Лицензия Spectral](public/fonts/spectral-OFL.txt)
- Иконки интерфейса поставляет пакет Lucide React. [Лицензии Lucide](https://lucide.dev/license)
- Сопровождающая лицензия модуля интеграции Sites хранится рядом с исходником. [Текст MIT](scripts/vite/sites-vite-plugin.LICENSE)

Для собственного кода «Порции» открытая лицензия не объявлена. Внешние наборы данных, шрифты и программные компоненты сохраняют свои лицензии.

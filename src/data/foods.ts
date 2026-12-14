// The food list for "build my own meals": common foods in Egypt and the Gulf.
// Numbers are averages per 100 g (or 100 ml), cooked where the name says so, or per piece.
// The person sets the amount; the app does the maths. They can also add their own food.

import { arCount } from '../i18n/arCount';
import { index, search } from './search';

export type FoodCat = 'protein' | 'carbs' | 'fats' | 'dairy' | 'fruit' | 'veg' | 'dishes' | 'snacks' | 'drinks' | 'mine';

export type Food = {
  id: string;
  en: string;
  ar: string;
  /** g / ml: the numbers are per 100. pc: the numbers are for one piece */
  unit: 'g' | 'ml' | 'pc';
  /** what one piece is called (egg, slice, tbsp…) */
  piece?: { en: string; ar: string };
  /** the amount suggested when it is added */
  serving: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  cat: FoodCat;
  /** other names it should be found by (both languages, common spellings) */
  alt: string;
};

type Row = [id: string, en: string, ar: string, unit: 'g' | 'ml' | string, serving: number, kcal: number, p: number, c: number, f: number, alt?: string];

const PIECES: Record<string, { en: string; ar: string }> = {
  egg: { en: 'egg', ar: 'بيضة' },
  slice: { en: 'slice', ar: 'شريحة' },
  piece: { en: 'piece', ar: 'قطعة' },
  loaf: { en: 'loaf', ar: 'رغيف' },
  tbsp: { en: 'tbsp', ar: 'ملعقة كبيرة' },
  tsp: { en: 'tsp', ar: 'ملعقة صغيرة' },
  scoop: { en: 'scoop', ar: 'مكيال' },
  cup: { en: 'cup', ar: 'كوب' },
  can: { en: 'can', ar: 'علبة' },
  bar: { en: 'bar', ar: 'لوح' },
  date: { en: 'date', ar: 'تمرة' },
};

const make = (cat: FoodCat, rows: Row[]): Food[] =>
  rows.map(([id, en, ar, unit, serving, kcal, protein, carbs, fat, alt = '']) => ({
    id,
    en,
    ar,
    unit: unit === 'g' || unit === 'ml' ? unit : 'pc',
    piece: unit === 'g' || unit === 'ml' ? undefined : PIECES[unit],
    serving,
    kcal,
    protein,
    carbs,
    fat,
    cat,
    alt,
  }));

export const foods: Food[] = [
  ...make('protein', [
    ['chicken-breast', 'Chicken breast (cooked)', 'صدر دجاج (مطهو)', 'g', 200, 165, 31, 0, 3.6, 'فراخ صدور بانيه grilled chicken fillet دجاج مشوي'],
    ['chicken-thigh', 'Chicken thigh, no skin (cooked)', 'فخذ دجاج بدون جلد (مطهو)', 'g', 180, 190, 25, 0, 10, 'فراخ اوراك وراك'],
    ['chicken-shawarma', 'Chicken shawarma (meat only)', 'شاورما دجاج (اللحم فقط)', 'g', 150, 185, 24, 3, 9, 'شاورمة فراخ'],
    ['turkey-breast', 'Turkey breast (cooked)', 'صدر ديك رومي (مطهو)', 'g', 150, 135, 30, 0, 1, 'تركي رومي حبش'],
    ['lean-beef', 'Lean beef (cooked)', 'لحم بقري قليل الدهن (مطهو)', 'g', 180, 190, 28, 0, 8, 'لحمة لحم احمر ستيك steak بتلو'],
    ['minced-beef', 'Lean minced beef (cooked)', 'لحم مفروم قليل الدهن (مطهو)', 'g', 150, 215, 26, 0, 12, 'لحمة مفرومة ground beef mince'],
    ['kofta', 'Beef kofta (grilled)', 'كفتة لحم (مشوية)', 'g', 150, 250, 20, 4, 17, 'كفته kebab كباب'],
    ['beef-burger', 'Beef burger patty (grilled)', 'قرص برجر لحم (مشوي)', 'piece', 1, 250, 20, 0, 18, 'برجر burger'],
    ['liver', 'Beef liver (cooked)', 'كبدة بقري (مطهوة)', 'g', 150, 175, 27, 5, 5, 'كبده'],
    ['lamb', 'Lamb (cooked, lean)', 'لحم ضأن (مطهو، قليل الدهن)', 'g', 150, 250, 26, 0, 16, 'خروف ضاني غنم'],
    ['white-fish', 'White fish (cooked)', 'سمك أبيض (مطهو)', 'g', 220, 110, 23, 0, 2, 'سمك فيليه بلطي هامور tilapia cod fish'],
    ['salmon', 'Salmon (cooked)', 'سلمون (مطهو)', 'g', 150, 206, 22, 0, 13, 'سالمون سمك'],
    ['tuna-can', 'Tuna in water (drained)', 'تونة في الماء (مصفّاة)', 'g', 120, 116, 26, 0, 1, 'تونه tuna تونا علبة'],
    ['sardines', 'Sardines in oil (drained)', 'سردين في الزيت (مصفّى)', 'g', 100, 208, 25, 0, 11, 'سردين'],
    ['shrimp', 'Shrimp (cooked)', 'جمبري (مطهو)', 'g', 150, 99, 24, 0, 0.5, 'روبيان prawns جمبرى قريدس'],
    ['egg', 'Whole egg', 'بيضة كاملة', 'egg', 3, 72, 6.3, 0.4, 5, '^بيض ^بيضه ^egg ^eggs مسلوق boiled omelette اومليت'],
    ['egg-white', 'Egg white', 'بياض بيضة', 'egg', 4, 17, 3.6, 0.2, 0, 'بياض البيض whites'],
    ['whey', 'Whey protein', 'واي بروتين', 'scoop', 1, 120, 24, 3, 1.5, 'بروتين protein powder shake مكمل'],
    ['lentils', 'Lentils (cooked)', 'عدس (مطهو)', 'g', 200, 116, 9, 20, 0.4, 'عدس شوربة lentil'],
    ['chickpeas', 'Chickpeas (cooked)', 'حمص حب (مطهو)', 'g', 150, 164, 9, 27, 2.6, 'حمص حمّص chickpea'],
    ['foul', 'Foul medames (plain)', 'فول مدمس (سادة)', 'g', 200, 110, 8, 18, 0.5, '^فول ^ful ^foul fava beans'],
    ['kidney-beans', 'Red kidney beans (cooked)', 'فاصوليا حمراء (مطهوة)', 'g', 150, 127, 9, 23, 0.5, 'فاصوليا لوبيا beans'],
    ['tofu', 'Tofu', 'توفو', 'g', 150, 76, 8, 2, 4.8, 'tofu توفو صويا soy'],
    ['falafel', 'Falafel (fried)', 'فلافل (مقلية)', 'piece', 4, 57, 2.3, 5.4, 3, 'طعمية طعميه ta3meya'],
  ]),
  ...make('carbs', [
    ['white-rice', 'White rice (cooked)', 'أرز أبيض (مطهو)', 'g', 150, 130, 2.7, 28, 0.3, 'رز ارز rice بسمتي'],
    ['basmati', 'Basmati rice (cooked)', 'أرز بسمتي (مطهو)', 'g', 150, 121, 3.5, 25, 0.4, 'رز بسمتى'],
    ['brown-rice', 'Brown rice (cooked)', 'أرز بني (مطهو)', 'g', 150, 123, 2.7, 26, 1, 'رز اسمر'],
    ['rice-vermicelli', 'Rice with vermicelli (cooked)', 'أرز بالشعرية (مطهو)', 'g', 150, 150, 2.8, 27, 3.5, 'رز بالشعرية شعريه رز مصري egyptian rice vermicelli'],
    ['granola', 'Granola', 'جرانولا', 'g', 40, 471, 10, 64, 20, 'جرانولا granola muesli ميوزلي'],
    ['oats', 'Oats (dry)', 'شوفان (جاف)', 'g', 60, 379, 13, 67, 7, 'شوفان oatmeal porridge كويكر'],
    ['pasta', 'Pasta (cooked)', 'مكرونة (مطهوة)', 'g', 200, 157, 5.8, 31, 0.9, 'مكرونه معكرونة باستا spaghetti macaroni'],
    ['potato', 'Potato (boiled or baked)', 'بطاطس (مسلوقة أو مشوية)', 'g', 200, 87, 1.9, 20, 0.1, 'بطاطا بطاطس potatoes'],
    ['sweet-potato', 'Sweet potato (baked)', 'بطاطا حلوة (مشوية)', 'g', 200, 90, 2, 21, 0.2, 'بطاطا بطاطس حلوه'],
    ['fries', 'French fries', 'بطاطس مقلية', 'g', 120, 312, 3.4, 41, 15, 'بطاطس محمرة شيبس fries chips'],
    ['brown-toast', 'Brown toast', 'توست أسمر', 'slice', 2, 75, 3.5, 13, 1, 'خبز توست bread عيش سن'],
    ['white-toast', 'White toast', 'توست أبيض', 'slice', 2, 80, 2.7, 15, 1, 'خبز توست bread'],
    ['baladi-bread', 'Baladi bread', 'خبز بلدي', 'loaf', 1, 270, 9, 55, 1.5, '^عيش ^خبز عيش بلدي ^bread'],
    ['arabic-bread', 'Arabic bread (pita)', 'خبز عربي', 'loaf', 1, 165, 5.5, 33, 0.7, 'عيش شامي لبناني pita خبز صاج'],
    ['tortilla', 'Tortilla wrap', 'خبز تورتيلا', 'piece', 1, 150, 4, 25, 3.5, 'تورتيلا wrap راب صاج'],
    ['bulgur', 'Bulgur (cooked)', 'برغل (مطهو)', 'g', 150, 83, 3, 19, 0.2, 'برغل bulgar'],
    ['freekeh', 'Freekeh (cooked)', 'فريكة (مطهوة)', 'g', 150, 130, 5, 25, 1, 'فريك فريكه'],
    ['quinoa', 'Quinoa (cooked)', 'كينوا (مطهوة)', 'g', 150, 120, 4.4, 21, 1.9, ''],
    ['couscous', 'Couscous (cooked)', 'كسكس (مطهو)', 'g', 150, 112, 3.8, 23, 0.2, 'كسكسي'],
    ['cornflakes', 'Corn flakes', 'كورن فليكس', 'g', 40, 357, 7.5, 84, 0.4, 'cereal رقائق الذرة'],
    ['rice-cake', 'Rice cake', 'كعكة أرز', 'piece', 2, 35, 0.7, 7.3, 0.3, 'رايس كيك rice cakes'],
    ['honey', 'Honey', 'عسل نحل', 'tbsp', 1, 64, 0, 17, 0, 'عسل'],
    ['jam', 'Jam', 'مربى', 'tbsp', 1, 50, 0, 13, 0, 'مربي'],
    ['sugar', 'Sugar', 'سكر', 'tsp', 1, 16, 0, 4, 0, ''],
  ]),
  ...make('fats', [
    ['olive-oil', 'Olive oil', 'زيت زيتون', 'tsp', 1, 40, 0, 0, 4.5, 'زيت oil'],
    ['coconut-oil', 'Coconut oil', 'زيت جوز الهند', 'tsp', 1, 40, 0, 0, 4.5, 'زيت جوز هند coconut'],
    ['chia', 'Chia seeds', 'بذور الشيا', 'tbsp', 1, 58, 2, 5, 3.7, 'شيا chia seeds بذور'],
    ['flax', 'Flax seeds', 'بذور الكتان', 'tbsp', 1, 55, 1.9, 3, 4.3, 'كتان بذر flaxseed linseed بذور'],
    ['butter', 'Butter', 'زبدة', 'tsp', 1, 36, 0, 0, 4, 'زبده سمن ghee سمنة'],
    ['tahini', 'Tahini', 'طحينة', 'tbsp', 1, 89, 2.6, 3, 8, 'طحينه طحينة tahina'],
    ['peanut-butter', 'Peanut butter', 'زبدة الفول السوداني', 'tbsp', 1, 94, 4, 3, 8, 'زبده فول سوداني peanut'],
    ['almonds', 'Almonds', 'لوز', 'g', 20, 579, 21, 22, 50, 'مكسرات nuts'],
    ['walnuts', 'Walnuts', 'جوز', 'g', 20, 654, 15, 14, 65, 'عين جمل جوز مكسرات nuts'],
    ['cashews', 'Cashews', 'كاجو', 'g', 20, 553, 18, 30, 44, 'مكسرات nuts'],
    ['peanuts', 'Peanuts', 'فول سوداني', 'g', 20, 567, 26, 16, 49, 'سوداني فول_سوداني مكسرات nuts'],
    ['mixed-nuts', 'Mixed nuts', 'مكسرات مشكّلة', 'g', 20, 607, 20, 21, 54, 'مكسرات nuts'],
    ['avocado', 'Avocado', 'أفوكادو', 'g', 80, 160, 2, 9, 15, 'افوكادو'],
    ['olives', 'Olives', 'زيتون', 'g', 30, 145, 1, 4, 15, ''],
    ['mayo', 'Mayonnaise', 'مايونيز', 'tbsp', 1, 94, 0, 0, 10, 'mayo'],
    ['hummus', 'Hummus dip', 'حمص بالطحينة', 'g', 60, 166, 8, 14, 10, 'حمص متبل dip'],
  ]),
  ...make('dairy', [
    ['greek-yogurt', 'Greek yogurt, low fat', 'زبادي يوناني قليل الدسم', 'g', 170, 73, 10, 4, 2, 'زبادى يوناني لبن yogurt yoghurt'],
    ['yogurt', 'Plain yogurt', 'زبادي', 'g', 170, 61, 3.5, 4.7, 3.3, 'زبادى روب لبن رائب yoghurt'],
    ['labneh', 'Labneh', 'لبنة', 'g', 50, 160, 6, 4, 13, 'لبنه'],
    ['milk-full', 'Milk, full fat', 'حليب كامل الدسم', 'ml', 250, 62, 3.2, 4.8, 3.3, 'لبن حليب ^milk'],
    ['milk-skim', 'Milk, skimmed', 'حليب خالي الدسم', 'ml', 250, 35, 3.4, 5, 0.1, 'لبن حليب خالى milk'],
    ['cottage', 'Cottage cheese', 'جبن قريش', 'g', 150, 98, 11, 3.4, 4.3, 'جبنة قريش cottage'],
    ['feta', 'Feta cheese', 'جبن فيتا', 'g', 40, 264, 14, 4, 21, 'جبنة بيضاء فيتا white cheese'],
    ['cheddar', 'Cheddar cheese', 'جبن شيدر', 'slice', 1, 80, 5, 0.3, 6.5, 'جبنة شيدر رومي cheese'],
    ['mozzarella', 'Mozzarella', 'جبن موزاريلا', 'g', 40, 280, 28, 3, 17, 'جبنة موتزاريلا'],
    ['halloumi', 'Halloumi', 'جبن حلوم', 'g', 60, 321, 22, 2, 25, 'جبنة حلومي'],
    ['cream-cheese', 'Cream cheese', 'جبن كريمي', 'tbsp', 1, 51, 0.9, 0.8, 5, 'جبنة كريمي كيري فيلادلفيا cream cheese spread'],
    ['light-cream-cheese', 'Cream cheese, light', 'جبن كريمي لايت', 'tbsp', 1, 30, 1.2, 1, 2.3, 'جبنة كريمي لايت light cream cheese'], 
    ['laban', 'Laban (buttermilk)', 'لبن رائب', 'ml', 250, 40, 3.3, 4.8, 0.9, 'لبن عيران ayran'],
  ]),
  ...make('fruit', [
    ['banana', 'Banana', 'موز', 'piece', 1, 105, 1.3, 27, 0.4, 'موزة'],
    ['apple', 'Apple', 'تفاح', 'piece', 1, 95, 0.5, 25, 0.3, 'تفاحة'],
    ['orange', 'Orange', 'برتقال', 'piece', 1, 62, 1.2, 15, 0.2, 'برتقالة'],
    ['dates', 'Dates', 'تمر', 'date', 3, 23, 0.2, 6, 0, 'بلح تمور'],
    ['strawberries', 'Strawberries', 'فراولة', 'g', 150, 32, 0.7, 7.7, 0.3, 'فراوله berries'],
    ['blueberries', 'Blueberries', 'توت أزرق', 'g', 100, 57, 0.7, 14, 0.3, 'توت berries'],
    ['grapes', 'Grapes', 'عنب', 'g', 150, 69, 0.7, 18, 0.2, ''],
    ['watermelon', 'Watermelon', 'بطيخ', 'g', 300, 30, 0.6, 7.6, 0.2, 'بطيخ حبحب جح'],
    ['mango', 'Mango', 'مانجو', 'g', 150, 60, 0.8, 15, 0.4, 'مانجا مانجه'],
    ['pineapple', 'Pineapple', 'أناناس', 'g', 150, 50, 0.5, 13, 0.1, 'اناناس'],
    ['pomegranate', 'Pomegranate', 'رمان', 'g', 150, 83, 1.7, 19, 1.2, 'رمّان'],
    ['guava', 'Guava', 'جوافة', 'g', 150, 68, 2.6, 14, 1, 'جوافه'],
    ['figs', 'Figs (fresh)', 'تين (طازج)', 'piece', 2, 37, 0.4, 9.6, 0.2, 'تين fig figs'],
    ['raisins', 'Raisins', 'زبيب', 'g', 20, 299, 3, 79, 0.5, ''],
    ['orange-juice', 'Orange juice', 'عصير برتقال', 'ml', 250, 45, 0.7, 10, 0.2, 'عصير juice'],
    ['khoshaf', 'Khoshaf (dried-fruit compote)', 'خشاف', 'g', 150, 120, 1.5, 28, 1.5, 'خشاف خوشاف ياميش مشمشية رمضان ramadan'],
  ]),
  ...make('veg', [
    ['salad', 'Green salad (no dressing)', 'سلطة خضراء (بدون صلصة)', 'g', 150, 20, 1, 4, 0.2, 'سلطه سلطة بلدي salad خضار'],
    ['cucumber', 'Cucumber', 'خيار', 'g', 100, 15, 0.7, 3.6, 0.1, ''],
    ['lettuce', 'Lettuce', 'خس', 'g', 100, 15, 1.4, 2.9, 0.2, 'خس lettuce iceberg رومين'],
    ['green-peas', 'Green peas (cooked)', 'بسلة (مطهوة)', 'g', 100, 84, 5.4, 15.6, 0.2, 'بسلة بازلاء بزاليا peas'],
    ['tomato', 'Tomato', 'طماطم', 'g', 100, 18, 0.9, 3.9, 0.2, 'بندورة قوطة'],
    ['broccoli', 'Broccoli (cooked)', 'بروكلي (مطهو)', 'g', 150, 35, 2.4, 7, 0.4, 'بروكولي'],
    ['spinach', 'Spinach (cooked)', 'سبانخ (مطهوة)', 'g', 150, 23, 3, 3.8, 0.3, ''],
    ['green-beans', 'Green beans (cooked)', 'فاصوليا خضراء (مطهوة)', 'g', 150, 35, 1.9, 8, 0.3, 'فاصوليا'],
    ['mixed-veg', 'Mixed vegetables (cooked)', 'خضار مشكّل (مطهو)', 'g', 150, 65, 3, 13, 0.3, 'خضار سوتيه vegetables'],
    ['zucchini', 'Zucchini (cooked)', 'كوسة (مطهوة)', 'g', 150, 17, 1.2, 3.1, 0.3, 'كوسه'],
    ['okra', 'Okra (cooked)', 'بامية (مطهوة)', 'g', 150, 33, 1.9, 7, 0.2, 'باميه'],
    ['molokhia', 'Molokhia (cooked)', 'ملوخية (مطهوة)', 'g', 200, 45, 3, 6, 1.2, 'ملوخيه'],
    ['carrot', 'Carrot', 'جزر', 'g', 100, 41, 0.9, 10, 0.2, ''],
    ['bell-pepper', 'Bell pepper', 'فلفل رومي', 'g', 100, 26, 1, 6, 0.3, 'فلفل الوان'],
    ['mushroom', 'Mushrooms', 'فطر', 'g', 100, 22, 3.1, 3.3, 0.3, 'مشروم عيش_الغراب mushroom'],
    ['eggplant', 'Eggplant (grilled)', 'باذنجان (مشوي)', 'g', 150, 35, 0.8, 8.7, 0.2, 'بتنجان بابا غنوج'],
  ]),
  ...make('dishes', [
    ['koshari', 'Koshari', 'كشري', 'g', 300, 150, 5, 27, 2.5, 'كشرى'],
    ['fattah', 'Fattah (rice, bread and meat)', 'فتة باللحم', 'g', 350, 190, 9, 20, 8, 'فته فتة fatta'],
    ['mahshi', 'Mahshi (stuffed vegetables)', 'محشي', 'g', 250, 130, 2.5, 22, 3.5, 'محشى ورق عنب'],
    ['kabsa', 'Chicken kabsa', 'كبسة دجاج', 'g', 350, 160, 9, 19, 5, 'كبسه مندي مجبوس'],
    ['mandi', 'Lamb mandi', 'مندي لحم', 'g', 350, 185, 9, 20, 7.5, 'مندى كبسة'],
    ['biryani', 'Chicken biryani', 'برياني دجاج', 'g', 350, 165, 8.5, 20, 5.5, 'بريانى'],
    ['shakshuka', 'Shakshuka', 'شكشوكة', 'g', 250, 95, 6, 5, 6, 'شكشوكه'],
    ['shawarma-wrap', 'Chicken shawarma wrap', 'ساندويتش شاورما دجاج', 'piece', 1, 450, 28, 40, 19, 'شاورما سندوتش sandwich'],
    ['pizza', 'Pizza (margherita)', 'بيتزا (مارغريتا)', 'slice', 2, 270, 11, 33, 10, 'بيتزا'],
    ['grilled-chicken-meal', 'Half grilled chicken', 'نصف دجاجة مشوية', 'piece', 1, 520, 62, 0, 30, 'فراخ مشوية شواية'],
    ['lentil-soup', 'Lentil soup', 'شوربة عدس', 'g', 300, 70, 4.5, 11, 1, 'شوربه'],
    ['fattoush', 'Fattoush salad', 'سلطة فتوش', 'g', 200, 90, 1.5, 10, 5, 'فتوش'],
    ['tabbouleh', 'Tabbouleh', 'تبولة', 'g', 150, 120, 2.5, 13, 7, 'تبوله'],
    ['sambousek-cheese', 'Sambousek, cheese (fried)', 'سمبوسة بالجبن (مقلية)', 'piece', 3, 95, 3, 9, 5.5, 'سمبوسة سمبوسك سمبوسه sambousek samosa جبنة رمضان ramadan'],
    ['sambousek-meat', 'Sambousek, meat (fried)', 'سمبوسة باللحم (مقلية)', 'piece', 3, 110, 4.5, 9, 6.5, 'سمبوسة سمبوسك سمبوسه sambousek samosa لحمة رمضان ramadan'],
  ]),
  ...make('snacks', [
    ['protein-bar', 'Protein bar', 'لوح بروتين', 'bar', 1, 200, 20, 20, 7, 'بروتين بار protein bar'],
    ['dark-chocolate', 'Dark chocolate', 'شوكولاتة داكنة', 'g', 20, 598, 8, 46, 43, 'شوكولا شيكولاتة chocolate'],
    ['milk-chocolate', 'Milk chocolate', 'شوكولاتة بالحليب', 'g', 25, 535, 7.5, 59, 30, 'شوكولا شيكولاتة chocolate'],
    ['biscuit', 'Plain biscuits', 'بسكويت سادة', 'piece', 3, 40, 0.6, 6, 1.5, 'بسكوت biscuits cookies'],
    ['popcorn', 'Popcorn (plain)', 'فشار (سادة)', 'g', 30, 387, 13, 78, 4.5, 'فشار بوشار'],
    ['chips', 'Potato chips', 'رقائق البطاطس', 'g', 30, 536, 7, 53, 35, 'شيبسي شيبس chips crisps'],
    ['ice-cream', 'Ice cream', 'آيس كريم', 'g', 100, 207, 3.5, 24, 11, 'ايس كريم جيلاتي'],
    ['kunafa', 'Kunafa', 'كنافة', 'g', 100, 400, 6, 50, 20, 'كنافه حلويات'],
    ['baklava', 'Baklava', 'بقلاوة', 'piece', 1, 170, 2.5, 20, 9, 'بقلاوه حلويات'],
    // Ramadan (one piece as sold / made at home)
    ['qatayef', 'Qatayef (nut-filled, fried, with syrup)', 'قطايف (محشوة بالمكسرات، مقلية بالقطر)', 'piece', 2, 190, 3.5, 26, 8, 'قطايف قطائف qatayef atayef رمضان ramadan حلويات'],
    ['qatayef-cheese', 'Qatayef (cheese, baked)', 'قطايف بالجبن (في الفرن)', 'piece', 2, 140, 5, 18, 5.5, 'قطايف قطائف جبنة qatayef رمضان ramadan'],
    ['luqaimat', 'Luqaimat', 'لقيمات', 'piece', 5, 45, 0.6, 6, 2, 'لقيمات لقمة القاضي زلابية عوامة awameh رمضان ramadan حلويات'],
  ]),
  ...make('drinks', [
    ['coffee-black', 'Black coffee', 'قهوة سادة', 'cup', 1, 2, 0.3, 0, 0, 'قهوه coffee اسبريسو espresso امريكانو'],
    ['latte', 'Latte, full-fat milk', 'لاتيه بحليب كامل الدسم', 'cup', 1, 150, 8, 12, 8, 'لاتيه قهوة بحليب كابتشينو cappuccino'],
    ['tea-sugar', 'Tea with 1 sugar', 'شاي بملعقة سكر', 'cup', 1, 18, 0, 4.5, 0, 'شاى tea'],
    ['cola', 'Cola', 'كولا', 'can', 1, 139, 0, 35, 0, 'بيبسي كوكاكولا pepsi coke مشروب غازي'],
    ['cola-zero', 'Cola zero', 'كولا زيرو', 'can', 1, 1, 0, 0, 0, 'بيبسي دايت diet zero'],
    ['karak', 'Karak tea', 'شاي كرك', 'cup', 1, 120, 3, 17, 4.5, 'كرك'],
    ['qamar-eldin', 'Qamar al-Din (apricot drink)', 'قمر الدين', 'ml', 250, 60, 0.3, 15, 0.1, 'قمر الدين قمردين مشمش apricot رمضان ramadan عصير'],
    ['tamarind', 'Tamarind drink', 'تمر هندي', 'ml', 250, 55, 0.2, 14, 0, 'تمر هندي tamarind رمضان ramadan عصير'],
    ['sobia', 'Sobia (coconut-rice drink)', 'سوبيا', 'ml', 250, 75, 1, 14, 2, 'سوبيا sobia رمضان ramadan'],
  ]),
];

export const foodById = (id: string, mine: Food[] = []) => mine.find((f) => f.id === id) ?? foods.find((f) => f.id === id);

/** What the amount is measured in, for showing next to the number. */
export const unitLabel = (f: Food, lang: 'en' | 'ar') => (f.unit === 'g' ? (lang === 'ar' ? 'جم' : 'g') : f.unit === 'ml' ? (lang === 'ar' ? 'مل' : 'ml') : (f.piece ?? PIECES.piece)[lang]);

/** Plural forms of each piece name (keyed by the English singular). */
const PIECE_FORMS: Record<string, { en: string; two: string; few: string; many: string }> = {
  egg: { en: 'eggs', two: 'بيضتان', few: 'بيضات', many: 'بيضة' },
  slice: { en: 'slices', two: 'شريحتان', few: 'شرائح', many: 'شريحة' },
  piece: { en: 'pieces', two: 'قطعتان', few: 'قطع', many: 'قطعة' },
  loaf: { en: 'loaves', two: 'رغيفان', few: 'أرغفة', many: 'رغيفًا' },
  tbsp: { en: 'tbsp', two: 'ملعقتان كبيرتان', few: 'ملاعق كبيرة', many: 'ملعقة كبيرة' },
  tsp: { en: 'tsp', two: 'ملعقتان صغيرتان', few: 'ملاعق صغيرة', many: 'ملعقة صغيرة' },
  scoop: { en: 'scoops', two: 'مكيالان', few: 'مكاييل', many: 'مكيالًا' },
  cup: { en: 'cups', two: 'كوبان', few: 'أكواب', many: 'كوبًا' },
  can: { en: 'cans', two: 'علبتان', few: 'علب', many: 'علبة' },
  bar: { en: 'bars', two: 'لوحان', few: 'ألواح', many: 'لوحًا' },
  date: { en: 'dates', two: 'تمرتان', few: 'تمرات', many: 'تمرة' },
};

/**
 * An amount with its unit, counted the right way: "150 g", "3 eggs", "1 egg";
 * Arabic: "150 جم", "بيضة واحدة", "شريحتان", "3 شرائح", "12 بيضة".
 */
export function amountText(f: Food, qty: number, lang: 'en' | 'ar', fmt: (v: number) => string = String): string {
  if (f.unit !== 'pc') return `${fmt(qty)} ${unitLabel(f, lang)}`;
  const piece = f.piece ?? PIECES.piece;
  const forms = PIECE_FORMS[piece.en];
  if (lang === 'en') return `${fmt(qty)} ${qty === 1 || !forms ? piece.en : forms.en}`;
  if (!forms) return `${fmt(qty)} ${piece.ar}`;
  const one = piece.ar.split(' ');
  // "بيضة واحدة", "ملعقة كبيرة واحدة"
  const single = `${piece.ar} ${one[0].endsWith('ة') ? 'واحدة' : 'واحد'}`;
  return arCount(qty, { one: Number.isInteger(qty) ? single : `{n} ${piece.ar}`, two: forms.two, few: `{n} ${forms.few}`, many: `{n} ${forms.many}`, hundred: `{n} ${piece.ar}` }, fmt);
}

/** The + / − step for the amount. */
export const stepFor = (f: Food) => (f.unit === 'pc' ? 1 : f.serving >= 100 ? 10 : 5);

/** Calories and macros of an amount of a food. */
export function macros(f: Food, qty: number) {
  const k = f.unit === 'pc' ? qty : qty / 100;
  return { kcal: f.kcal * k, protein: f.protein * k, carbs: f.carbs * k, fat: f.fat * k };
}

const CAT_WORDS: Record<FoodCat, string> = {
  protein: 'protein بروتين لحوم meat',
  carbs: 'carbs carb نشويات كربوهيدرات كارب',
  fats: 'fats fat دهون',
  dairy: 'dairy البان ألبان',
  fruit: 'fruit fruits فاكهة فواكه',
  veg: 'vegetables veg خضار خضروات',
  dishes: 'dish meal طبق وجبة اكلة',
  snacks: 'snack sweet حلويات سناك',
  drinks: 'drink مشروب مشروبات',
  mine: 'mine my',
};

/** Built-in foods with meat, chicken or fish (everything else is vegetarian: eggs and dairy allowed). */
const MEAT = new Set([
  'chicken-breast', 'chicken-thigh', 'chicken-shawarma', 'turkey-breast', 'lean-beef', 'minced-beef', 'kofta', 'beef-burger', 'liver', 'lamb',
  'white-fish', 'salmon', 'tuna-can', 'sardines', 'shrimp', 'kabsa', 'mandi', 'biryani', 'shawarma-wrap', 'grilled-chicken-meal', 'sambousek-meat',
]);

/** Ideas a food should be found by, worked out from its numbers: "protein", "low fat"… */
function ideas(f: Food): string {
  const out = [CAT_WORDS[f.cat]];
  if (f.cat !== 'mine' && !MEAT.has(f.id)) out.push('vegetarian veggie نباتي');
  const kcal = f.kcal || 1;
  if ((f.protein * 4) / kcal >= 0.3) out.push('protein بروتين high-protein');
  if ((f.carbs * 4) / kcal >= 0.6) out.push('carbs carb نشويات كارب');
  if ((f.fat * 9) / kcal >= 0.6) out.push('fat fats دهون');
  return out.join(' ');
}

/** A ready-to-search list (the built-in foods plus the person's own). */
export function foodFinder(mine: Food[], lang: 'en' | 'ar') {
  const list = index(
    [...mine, ...foods],
    (f) => (lang === 'ar' ? `${f.ar} ${f.en}` : `${f.en} ${f.ar}`),
    (f) => `${f.alt} ${ideas(f)}`,
    // on a tie ("protein"), the foods richest in protein come first
    (f) => Math.min(8, ((f.protein * 4) / (f.kcal || 1)) * 8),
  );
  return (q: string, limit?: number) => search(list, q, limit);
}

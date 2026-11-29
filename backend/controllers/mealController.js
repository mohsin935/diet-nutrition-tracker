const Meal = require('../models/meal');
const mongoose = require('mongoose');

// Business Logic Layer: Meal Logging & Daily Calculations
exports.logMeal = async (req, res) => {
    try {
        const { userId, name, category, calories, protein, carbs, fats, qty } = req.body;
        const finalQty = qty === undefined ? 1 : qty;
        const finalProtein = protein === undefined ? 0 : protein;
        const finalCarbs = carbs === undefined ? 0 : carbs;
        const finalFats = fats === undefined ? 0 : fats;
        const finalCategory = category === undefined ? 'Snack' : category;
        

        if (
            typeof name !== 'string' ||
            !name.trim() ||
            !mongoose.Types.ObjectId.isValid(userId) ||
            typeof calories !== 'number' ||
            !Number.isFinite(calories) ||
            calories <= 0 ||
            !Number.isInteger(finalQty) ||
            finalQty <= 0 ||
            typeof finalProtein !== 'number' ||
            !Number.isFinite(finalProtein) ||
            finalProtein < 0 ||
            typeof finalCarbs !== 'number' ||
            !Number.isFinite(finalCarbs) ||
            finalCarbs < 0 ||
            typeof finalFats !== 'number' ||
            !Number.isFinite(finalFats) ||
            finalFats < 0 ||
            !['Breakfast', 'Lunch', 'Dinner', 'Snack'].includes(finalCategory)
        ) {
            return res.status(400).json({ success: false, message: 'Please provide valid meal details.' });
        }

        const newMeal = new Meal({
            userId,
            name: name.trim(),
            category: finalCategory,
            calories: calories * finalQty,
            protein: finalProtein * finalQty,
            carbs: finalCarbs * finalQty,
            fats: finalFats * finalQty,
            qty: finalQty
        });

        await newMeal.save();
        res.status(201).json({ success: true, message: 'Meal logged successfully', meal: newMeal });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.getTodayMeals = async (req, res) => {
    try {
        const { userId } = req.params;
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);
        const startOfNextDay = new Date(startOfDay);
        startOfNextDay.setDate(startOfNextDay.getDate() + 1);

        const meals = await Meal.find({ userId, date: { $gte: startOfDay, $lt: startOfNextDay } });

        // Calculate totals on backend (BLL)
        const totalCals = meals.reduce((sum, item) => sum + item.calories, 0);
        const totalProtein = meals.reduce((sum, item) => sum + item.protein, 0);

        res.status(200).json({
            success: true,
            summary: { totalCals, totalProtein, mealsCount: meals.length },
            meals
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.getMealsByDate = async (req, res) => {
    try {
        const { userId, date } = req.params;
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ success: false, message: 'A valid user ID is required.' });
        }

        const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
        if (!dateMatch) {
            return res.status(400).json({ success: false, message: 'Date must be in YYYY-MM-DD format.' });
        }

        const [, year, month, day] = dateMatch;
        const startOfDay = new Date(0);
        startOfDay.setFullYear(Number(year), Number(month) - 1, Number(day));
        startOfDay.setHours(0, 0, 0, 0);
        if (
            startOfDay.getFullYear() !== Number(year) ||
            startOfDay.getMonth() !== Number(month) - 1 ||
            startOfDay.getDate() !== Number(day)
        ) {
            return res.status(400).json({ success: false, message: 'Please provide a valid calendar date.' });
        }

        const startOfNextDay = new Date(startOfDay);
        startOfNextDay.setDate(startOfNextDay.getDate() + 1);
        const meals = await Meal.find({
            userId,
            date: { $gte: startOfDay, $lt: startOfNextDay }
        });

        res.status(200).json({ success: true, date, meals });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.getMonthlyMeals = async (req, res) => {
    try {
        const { userId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ success: false, message: 'A valid user ID is required.' });
        }

        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);
        const startDate = new Date(startOfToday);
        startDate.setDate(startDate.getDate() - 29);
        const startOfTomorrow = new Date(startOfToday);
        startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);
        const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

        const days = await Meal.aggregate([
            {
                $match: {
                    userId: new mongoose.Types.ObjectId(userId),
                    date: { $gte: startDate, $lt: startOfTomorrow }
                }
            },
            {
                $group: {
                    _id: {
                        $dateToString: {
                            format: '%Y-%m-%d',
                            date: '$date',
                            timezone
                        }
                    },
                    totalCalories: { $sum: '$calories' },
                    totalProtein: { $sum: { $ifNull: ['$protein', 0] } },
                    totalCarbs: { $sum: { $ifNull: ['$carbs', 0] } },
                    totalFats: { $sum: { $ifNull: ['$fats', 0] } }
                }
            },
            { $sort: { _id: 1 } },
            {
                $project: {
                    _id: 0,
                    date: '$_id',
                    totalCalories: 1,
                    totalProtein: 1,
                    totalCarbs: 1,
                    totalFats: 1
                }
            }
        ]);

        res.status(200).json({ success: true, days });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.deleteMeal = async (req, res) => {
    try {
        const { mealId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(mealId)) {
            return res.status(400).json({ success: false, message: 'A valid meal ID is required.' });
        }

        const meal = await Meal.findByIdAndDelete(mealId);
        if (!meal) {
            return res.status(404).json({ success: false, message: 'Meal not found.' });
        }

        res.status(200).json({ success: true, message: 'Meal deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.deleteTodayMeals = async (req, res) => {
    try {
        const { userId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ success: false, message: 'A valid user ID is required.' });
        }

        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);
        const startOfNextDay = new Date(startOfDay);
        startOfNextDay.setDate(startOfNextDay.getDate() + 1);

        const result = await Meal.deleteMany({
            userId,
            date: { $gte: startOfDay, $lt: startOfNextDay }
        });

        res.status(200).json({
            success: true,
            message: "Today's meals were cleared.",
            deletedCount: result.deletedCount
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};
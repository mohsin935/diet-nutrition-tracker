const express = require('express');
const router = express.Router();
const mealController = require('../controllers/mealController');

// Meal Operations Routes
router.post('/log', mealController.logMeal);
router.get('/today/:userId', mealController.getTodayMeals);
router.get('/by-date/:userId/:date', mealController.getMealsByDate);
router.get('/monthly/:userId', mealController.getMonthlyMeals);
router.delete('/:mealId', mealController.deleteMeal);
router.delete('/today/:userId', mealController.deleteTodayMeals);

module.exports = router;
'use strict';

const express = require('express');
const bcrypt = require('bcryptjs');
const { parse } = require('basic-auth');
const { User, Course } = require('./models');

const router = express.Router();

// handle the async errors
function asyncHandler(cb) {
    return async (req, res, next) => {
        try {
            await cb(req, res, next);
        } catch (error) {
            next(error);
        }
    };
}

// authenticate the user
const authenticateUser = asyncHandler(async (req, res, next) => {
    let message;

    const credentials = parse(req.headers.authorization || '');

    if (credentials) {
        const user = await User.findOne({
            where: { emailAddress: credentials.name }
        });

        if (user) {
            const authenticated = bcrypt.compareSync(
                credentials.pass,
                user.password
            );

            if (authenticated) {
                console.log(`Authentication successful for username: ${user.emailAddress}`);
                req.currentUser = user;
            } else {
                message = `Authentication failure for username: ${user.emailAddress}`;
            }
        } else {
            message = `User not found for username: ${credentials.name}`;
        }
    } else {
        message = 'Auth header not found';
    }

    if (message) {
        console.warn(message);
        res.status(401).json({ message: 'Access Denied' });
    } else {
        next();
    }
});

// get current authenticated user
router.get('/users', authenticateUser, asyncHandler(async (req, res) => {
    const user = req.currentUser;

    res.json({
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        emailAddress: user.emailAddress
    });
}));

// create a new user
router.post('/users', asyncHandler(async (req, res) => {
    try {
        const user = req.body;

        if (user.password) {
            user.password = bcrypt.hashSync(user.password, 10);
        }

        await User.create(user);
        res.location('/');
        res.status(201).end();
    } catch (error) {
        if (error.name === 'SequelizeValidationError') {
            const errors = error.errors.map(err => err.message);
            res.status(400).json({ errors });
        } else {
            throw error;
        }
    }
}));

// get all courses and associated users
router.get('/courses', asyncHandler(async (req, res) => {
    const courses = await Course.findAll({
        include: [{
            model: User
        }]
    });

    res.json(courses);
}));

// get a specific individual course and associated user
router.get('/courses/:id', asyncHandler(async (req, res) => {
    const course = await Course.findByPk(req.params.id, {
        include: [{
            model: User
        }]
    });

    if (course) {
        res.json(course);
    } else {
        res.status(404).json({ message: 'Course not found' });
    }
}));

// create a new course
router.post('/courses', authenticateUser, asyncHandler(async (req, res) => {
    try {
        const course = await Course.create(req.body);

        res.location('/api/courses/' + course.id);
        res.status(201).end();
    } catch (error) {
        if (error.name === 'SequelizeValidationError') {
            const errors = error.errors.map(err => err.message);
            res.status(400).json({ errors });
        } else {
            throw error;
        }
    }
}));

// update a specific course
router.put('/courses/:id', authenticateUser, asyncHandler(async (req, res) => {
    try {
        const course = await Course.findByPk(req.params.id);

        if (course) {
            await course.update(req.body);
            res.status(204).end();
        } else {
            res.status(404).json({ message: 'Course not found' });
        }
    } catch (error) {
        if (error.name === 'SequelizeValidationError') {
            const errors = error.errors.map(err => err.message);
            res.status(400).json({ errors });
        } else {
            throw error;
        }
    }
}));

// delete a specific course
router.delete('/courses/:id', authenticateUser, asyncHandler(async (req, res) => {
    const course = await Course.findByPk(req.params.id);

    if (course) {
        await course.destroy();
        res.status(204).end();
    } else {
        res.status(404).json({ message: 'Course not found' });
    }
}));

module.exports = router;
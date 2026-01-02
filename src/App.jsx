import React, { useState, useEffect } from 'react';
import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';
import { supabase } from './supabaseClient';
import { format } from 'date-fns';
import './App.css';

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState({ 'To Do': [], 'In Progress': [], 'Done': [] });
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [isLogin, setIsLogin] = useState(true);
  const [users, setUsers] = useState([]);
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDescription, setTaskDescription] = useState('');
  const [taskStatus, setTaskStatus] = useState('To Do');
  const [taskAssignedTo, setTaskAssignedTo] = useState('');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [editingTask, setEditingTask] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    checkUser();
    setupAuthListener();
  }, []);

  useEffect(() => {
    if (user) {
      fetchTasks();
      fetchUsers();
    }
  }, [user]);

  const setupAuthListener = () => {
    supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });
  };

  const checkUser = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    setUser(session?.user ?? null);
    setLoading(false);
  };

  const fetchUsers = async () => {
    const { data, error } = await supabase.from('profiles').select('*');
    if (data) setUsers(data);
  };

  const fetchTasks = async () => {
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching tasks:', error);
      return;
    }

    if (data) {
      const tasksByStatus = {
        'To Do': data.filter(t => t.status === 'To Do'),
        'In Progress': data.filter(t => t.status === 'In Progress'),
        'Done': data.filter(t => t.status === 'Done')
      };
      setTasks(tasksByStatus);
    }
  };

  const handleSignUp = async (e) => {
    e.preventDefault();
    setError('');
    
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName
        }
      }
    });

    if (error) {
      setError(error.message);
      return;
    }

    alert('Sign up successful! Please check your email to verify your account.');
    setShowAuthModal(false);
    resetAuthForm();
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError(error.message);
      return;
    }

    setShowAuthModal(false);
    resetAuthForm();
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setTasks({ 'To Do': [], 'In Progress': [], 'Done': [] });
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    
    const taskData = {
      title: taskTitle,
      description: taskDescription,
      status: taskStatus,
      assigned_to: taskAssignedTo || null,
      due_date: taskDueDate || null,
      created_by: user.id
    };

    if (editingTask) {
      const { error } = await supabase
        .from('tasks')
        .update(taskData)
        .eq('id', editingTask.id);

      if (error) {
        alert('Error updating task: ' + error.message);
        return;
      }
    } else {
      const { error } = await supabase.from('tasks').insert([taskData]);

      if (error) {
        alert('Error creating task: ' + error.message);
        return;
      }
    }

    setShowTaskModal(false);
    resetTaskForm();
    // Reload page to show tasks immediately
    window.location.reload();
  };

  const handleDeleteTask = async (taskId) => {
    if (!window.confirm('Are you sure you want to delete this task?')) return;

    const { error } = await supabase.from('tasks').delete().eq('id', taskId);

    if (error) {
      alert('Error deleting task: ' + error.message);
      return;
    }

    await fetchTasks();
  };

  const handleEditTask = (task) => {
    setEditingTask(task);
    setTaskTitle(task.title);
    setTaskDescription(task.description || '');
    setTaskStatus(task.status);
    setTaskAssignedTo(task.assigned_to || '');
    setTaskDueDate(task.due_date || '');
    setShowTaskModal(true);
  };

  const onDragEnd = async (result) => {
    const { destination, source, draggableId } = result;

    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;

    const sourceColumn = tasks[source.droppableId];
    const destColumn = tasks[destination.droppableId];
    const task = sourceColumn.find(t => t.id === draggableId);

    if (source.droppableId === destination.droppableId) {
      const newColumn = Array.from(sourceColumn);
      newColumn.splice(source.index, 1);
      newColumn.splice(destination.index, 0, task);

      setTasks({
        ...tasks,
        [source.droppableId]: newColumn
      });
    } else {
      const newSourceColumn = Array.from(sourceColumn);
      newSourceColumn.splice(source.index, 1);

      const newDestColumn = Array.from(destColumn);
      newDestColumn.splice(destination.index, 0, { ...task, status: destination.droppableId });

      setTasks({
        ...tasks,
        [source.droppableId]: newSourceColumn,
        [destination.droppableId]: newDestColumn
      });

      const { error } = await supabase
        .from('tasks')
        .update({ status: destination.droppableId })
        .eq('id', draggableId);

      if (error) {
        alert('Error moving task: ' + error.message);
        await fetchTasks();
      }
    }
  };

  const resetTaskForm = () => {
    setTaskTitle('');
    setTaskDescription('');
    setTaskStatus('To Do');
    setTaskAssignedTo('');
    setTaskDueDate('');
    setEditingTask(null);
  };

  const resetAuthForm = () => {
    setEmail('');
    setPassword('');
    setFullName('');
    setError('');
  };

  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  if (!user) {
    return (
      <div className="auth-container">
        <div className="auth-box">
          <h1>📋 Task Board</h1>
          <p>Manage your tasks efficiently with our Kanban board</p>
          <button onClick={() => { setShowAuthModal(true); setIsLogin(true); }} className="btn-primary">
            Login
          </button>
          <button onClick={() => { setShowAuthModal(true); setIsLogin(false); }} className="btn-secondary">
            Sign Up
          </button>
        </div>

        {showAuthModal && (
          <div className="modal-overlay" onClick={() => setShowAuthModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <h2>{isLogin ? 'Login' : 'Sign Up'}</h2>
              {error && <div className="error-message">{error}</div>}
              <form onSubmit={isLogin ? handleLogin : handleSignUp}>
                {!isLogin && (
                  <input
                    type="text"
                    placeholder="Full Name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                )}
                <input
                  type="email"
                  placeholder="Email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                <input
                  type="password"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button type="submit" className="btn-primary">
                  {isLogin ? 'Login' : 'Sign Up'}
                </button>
              </form>
              <p className="toggle-auth">
                {isLogin ? "Don't have an account? " : "Already have an account? "}
                <span onClick={() => { setIsLogin(!isLogin); setError(''); }}>
                  {isLogin ? 'Sign Up' : 'Login'}
                </span>
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>📋 Task Board</h1>
        <div className="header-actions">
          <span className="user-email">{user.email}</span>
          <button onClick={() => { resetTaskForm(); setShowTaskModal(true); }} className="btn-primary">
            + New Task
          </button>
          <button onClick={handleLogout} className="btn-secondary">
            Logout
          </button>
        </div>
      </header>

      <DragDropContext onDragEnd={onDragEnd}>
        <div className="board">
          {['To Do', 'In Progress', 'Done'].map(columnId => (
            <div key={columnId} className="column">
              <div className="column-header">
                <h2>{columnId}</h2>
                <span className="task-count">{tasks[columnId].length}</span>
              </div>
              <Droppable droppableId={columnId}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`task-list ${snapshot.isDraggingOver ? 'dragging-over' : ''}`}
                  >
                    {tasks[columnId].map((task, index) => (
                      <Draggable key={task.id} draggableId={String(task.id)} index={index}>
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            {...provided.dragHandleProps}
                            className={`task-card ${snapshot.isDragging ? 'dragging' : ''}`}
                          >
                            <h3>{task.title}</h3>
                            {task.description && <p>{task.description}</p>}
                            {task.assigned_to_profile && (
                              <div className="task-assigned">
                                👤 {task.assigned_to_profile.full_name || task.assigned_to_profile.email}
                              </div>
                            )}
                            {task.due_date && (
                              <div className="task-due-date">
                                📅 {format(new Date(task.due_date), 'MMM dd, yyyy')}
                              </div>
                            )}
                            <div className="task-actions">
                              <button onClick={() => handleEditTask(task)} className="btn-edit">
                                Edit
                              </button>
                              <button onClick={() => handleDeleteTask(task.id)} className="btn-delete">
                                Delete
                              </button>
                            </div>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </div>
          ))}
        </div>
      </DragDropContext>

      {showTaskModal && (
        <div className="modal-overlay" onClick={() => { setShowTaskModal(false); resetTaskForm(); }}>
          <div className="modal-content task-modal" onClick={(e) => e.stopPropagation()}>
            <h2>{editingTask ? 'Edit Task' : 'Create New Task'}</h2>
            <form onSubmit={handleCreateTask}>
              <input
                type="text"
                placeholder="Task Title"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                required
              />
              <textarea
                placeholder="Task Description"
                value={taskDescription}
                onChange={(e) => setTaskDescription(e.target.value)}
                rows="3"
              />
              <select value={taskStatus} onChange={(e) => setTaskStatus(e.target.value)}>
                <option value="To Do">To Do</option>
                <option value="In Progress">In Progress</option>
                <option value="Done">Done</option>
              </select>
              <select value={taskAssignedTo} onChange={(e) => setTaskAssignedTo(e.target.value)}>
                <option value="">Unassigned</option>
                {users.map(u => (
                  <option key={u.id} value={u.id}>
                    {u.full_name || u.email}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={taskDueDate}
                onChange={(e) => setTaskDueDate(e.target.value)}
              />
              <div className="modal-buttons">
                <button type="submit" className="btn-primary">
                  {editingTask ? 'Update Task' : 'Create Task'}
                </button>
                <button type="button" onClick={() => { setShowTaskModal(false); resetTaskForm(); }} className="btn-secondary">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;